-------------------------- MODULE PlayedEncounters --------------------------
(***************************************************************************)
(* The "Played" mark of one encounter while game masters start, end and    *)
(* reopen its fight in several sessions.                                   *)
(*                                                                         *)
(* The fight lives in the session document, the mark in the encounter      *)
(* document. A command saves the session first and the encounter second,   *)
(* without a transaction. Every action below is one database call of the   *)
(* code named above it; everything a request does between two database     *)
(* calls only touches its own memory.                                      *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    Sessions,          \* live sessions of the campaign that run this encounter
    Commands,          \* requests, each handled once
    Kinds,             \* which commands may arrive, a subset of AllKinds
    Overlap,           \* TRUE: a request may arrive while another one is handled
    MaxOtherEdits,     \* saves of the same documents by other commands (rename, notes)
    SecondWriteFails,  \* TRUE: the server or MongoDB may fail after the session is saved
    MaxRetries         \* SessionEditor.MaxRetries = PlayedEncounters.MaxRetries = 3

AllKinds == {"Start", "End", "Reopen"}
Never == 0             \* EndedAt = null, PlayedAt = null

ASSUME Kinds \subseteq AllKinds

VARIABLES
    session,     \* [fight: id of the SessionFight, endedAt, version] per session
    encounter,   \* [playedAt, version]
    request,     \* what each request holds in memory
    clock,       \* IClock, one tick per reading
    otherEdits,
    takenBack    \* only for the properties: ends of fights that were reopened

vars == <<session, encounter, request, clock, otherEdits, takenBack>>

NoMemory == [at |-> "new", kind |-> "none", session |-> "none", now |-> Never, loadedSession |-> Never,
             expectedFight |-> Never, expectedEnd |-> Never, endedAt |-> Never,
             loadedEncounter |-> Never, newMark |-> Never, attempt |-> 0]

Request(at) == [NoMemory EXCEPT !.at = at]

Finished == {"done", "rejected", "failed"}
Handled(c) == request[c].at \notin (Finished \cup {"new"})
Quiet == \A c \in Commands : ~Handled(c)

Latest(times) == CHOOSE t \in times : \A other \in times : t >= other

Init ==
    /\ session = [s \in Sessions |-> [fight |-> 1, endedAt |-> Never, version |-> 1]]
    /\ encounter = [playedAt |-> Never, version |-> 1]
    /\ request = [c \in Commands |-> Request("new")]
    /\ clock = 0
    /\ otherEdits = 0
    /\ takenBack = {}

(* SessionEditor.SaveAsync, first attempt: sessions.LoadLiveAsync *)
LoadSession(c, kind, s) ==
    /\ request[c].at = "new"
    /\ Overlap \/ Quiet
    /\ clock' = clock + 1
    /\ request' = [request EXCEPT ![c] =
           [Request("saveSession") EXCEPT
               !.kind = kind, !.session = s, !.now = clock + 1,
               !.loadedSession = session[s].version,
               !.expectedFight = session[s].fight, !.expectedEnd = session[s].endedAt]]
    /\ UNCHANGED <<session, encounter, otherEdits, takenBack>>

(* SessionEditor.SaveAsync, retry: load again, reject when SessionParts.Fight changed *)
ReloadSession(c) ==
    /\ request[c].at = "reloadSession"
    /\ LET r == request[c]
           stored == session[r.session]
       IN IF stored.fight # r.expectedFight \/ stored.endedAt # r.expectedEnd
          THEN /\ request' = [request EXCEPT ![c] = Request("rejected")]
               /\ clock' = clock
          ELSE /\ request' = [request EXCEPT ![c].at = "saveSession", ![c].now = clock + 1,
                                             ![c].loadedSession = stored.version]
               /\ clock' = clock + 1
    /\ UNCHANGED <<session, encounter, otherEdits, takenBack>>

(* Session.StartFight, EndFight or ReopenFight, then MongoSessionRepository.UpdateAsync *)
SaveSession(c) ==
    /\ request[c].at = "saveSession"
    /\ LET r == request[c]
           stored == session[r.session]
           wasEnded == r.expectedEnd # Never
           end == IF wasEnded THEN r.expectedEnd ELSE r.now
           saved == CASE r.kind = "Start" ->
                             [fight |-> IF wasEnded THEN stored.fight + 1 ELSE stored.fight, endedAt |-> Never]
                      [] r.kind = "End" -> [fight |-> stored.fight, endedAt |-> end]
                      [] r.kind = "Reopen" -> [fight |-> stored.fight, endedAt |-> Never]
       IN IF stored.version = r.loadedSession
          THEN /\ session' = [session EXCEPT ![r.session] =
                      [fight |-> saved.fight, endedAt |-> saved.endedAt, version |-> stored.version + 1]]
               /\ takenBack' = IF r.kind = "Reopen" /\ wasEnded THEN takenBack \cup {r.expectedEnd} ELSE takenBack
               /\ request' = [request EXCEPT ![c] =
                      IF r.kind = "End" \/ (r.kind = "Reopen" /\ wasEnded)
                      THEN [Request("loadEncounter") EXCEPT !.kind = r.kind, !.session = r.session, !.endedAt = end]
                      ELSE Request("done")]
          ELSE /\ request' = [request EXCEPT ![c] =
                      IF r.attempt < MaxRetries
                      THEN [r EXCEPT !.at = "reloadSession", !.attempt = r.attempt + 1]
                      ELSE Request("rejected")]
               /\ UNCHANGED <<session, takenBack>>
    /\ UNCHANGED <<encounter, clock, otherEdits>>

(* PlayedEncounters.ChangeAsync: encounters.FindByIdAsync.                 *)
(* MarkAsync marks an unmarked encounter; TakeBackAsync goes on only when  *)
(* the mark is the one of the reopened fight.                              *)
LoadEncounter(c) ==
    /\ request[c].at = "loadEncounter"
    /\ LET r == request[c]
           loaded == [r EXCEPT !.loadedEncounter = encounter.version]
       IN request' = [request EXCEPT ![c] =
              CASE r.kind = "End" /\ encounter.playedAt = Never ->
                       [loaded EXCEPT !.at = "saveEncounter", !.newMark = r.endedAt]
                [] r.kind = "Reopen" /\ encounter.playedAt = r.endedAt ->
                       [loaded EXCEPT !.at = "readOtherFights"]
                [] OTHER -> Request("done")]
    /\ UNCHANGED <<session, encounter, clock, otherEdits, takenBack>>

(* PlayedEncounters.LastEndedFightAsync: sessions.ListByCampaignsAsync *)
ReadOtherFights(c) ==
    /\ request[c].at = "readOtherFights"
    /\ request' = [request EXCEPT ![c].at = "saveEncounter",
                                  ![c].newMark = Latest({session[s].endedAt : s \in Sessions})]
    /\ UNCHANGED <<session, encounter, clock, otherEdits, takenBack>>

(* MongoEncounterRepository.UpdateAsync *)
SaveEncounter(c) ==
    /\ request[c].at = "saveEncounter"
    /\ LET r == request[c]
       IN IF encounter.version = r.loadedEncounter
          THEN /\ encounter' = [playedAt |-> r.newMark, version |-> encounter.version + 1]
               /\ request' = [request EXCEPT ![c] = Request("done")]
          ELSE /\ request' = [request EXCEPT ![c] =
                      IF r.attempt < MaxRetries
                      THEN [r EXCEPT !.at = "loadEncounter", !.attempt = r.attempt + 1,
                                     !.loadedEncounter = Never, !.newMark = Never]
                      ELSE Request("failed")]
               /\ UNCHANGED encounter
    /\ UNCHANGED <<session, clock, otherEdits, takenBack>>

(* The session is saved, then the server stops or MongoDB does not answer *)
FailSecondWrite(c) ==
    /\ SecondWriteFails
    /\ request[c].at \in {"loadEncounter", "readOtherFights", "saveEncounter"}
    /\ request' = [request EXCEPT ![c] = Request("failed")]
    /\ UNCHANGED <<session, encounter, clock, otherEdits, takenBack>>

(* ChangeSessionNotes, ChangeSessionPath, ...: a new version, the same fight *)
EditSession(s) ==
    /\ ~Quiet /\ otherEdits < MaxOtherEdits
    /\ session' = [session EXCEPT ![s].version = @ + 1]
    /\ otherEdits' = otherEdits + 1
    /\ UNCHANGED <<encounter, request, clock, takenBack>>

(* RenameEncounter, ChangeEncounterCombatants, ...: a new version, the same mark *)
EditEncounter ==
    /\ ~Quiet /\ otherEdits < MaxOtherEdits
    /\ encounter' = [encounter EXCEPT !.version = @ + 1]
    /\ otherEdits' = otherEdits + 1
    /\ UNCHANGED <<session, request, clock, takenBack>>

NothingLeft == (\A c \in Commands : request[c].at \in Finished) /\ UNCHANGED vars

Next ==
    \/ \E c \in Commands :
           \/ \E kind \in Kinds, s \in Sessions : LoadSession(c, kind, s)
           \/ ReloadSession(c) \/ SaveSession(c)
           \/ LoadEncounter(c) \/ ReadOtherFights(c) \/ SaveEncounter(c)
           \/ FailSecondWrite(c)
    \/ \E s \in Sessions : EditSession(s)
    \/ EditEncounter
    \/ NothingLeft

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* The promises of ADR-020, once no request is being handled *)

(* An encounter is not marked as played by a fight that was reopened. *)
NoMarkOfAReopenedFight == Quiet => encounter.playedAt \notin takenBack

(* An encounter whose fight has ended in a live session is marked as played. *)
EndedFightIsMarked ==
    Quiet => ((\E s \in Sessions : session[s].endedAt # Never) => encounter.playedAt # Never)
=============================================================================
