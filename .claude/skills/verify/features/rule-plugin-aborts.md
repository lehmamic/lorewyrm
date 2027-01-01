# Read why a rule plugin could not finish

A person whose rule plugin aborts is told in their language that the plugin could not finish the check, which plugin and version it was, that
their input is not the cause and that the draft is kept. They never read a technical text. An agent is told the same.

## Sub-features

- `server-abort` shows the sentence when the plugin goes over a limit of the server: statements or time, memory, recursion.
- `draft-kept` still has the draft and its choice after a reload.
- `browser-abort` shows the same when the plugin does not end in the browser, in the runner and in the dialog that changes a choice.
- `refusal-readable` shows what the server says when it refuses on purpose.
- `general-sentence` shows one general sentence without a connection, in the runner and in a toast.
- `abort-language` follows the language of the person, also at the width of a phone.
- `agent-told` answers an agent with the plugin, the version and that nothing was changed, without the reason.
- `values-repeated` keeps the old values of a finished character whose calculation failed, marked as out of date, and calculates them again
  when the character is read a minute later or more.

## How to get to it (user POV)

- `My characters`, or `Characters` in a campaign, `Create character`, then `Finish`, with a rule system whose plugin aborts.
- The page of a character, the pencil `Change <choice>`, then `Save`.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `cracked-bell`, whose one choice decides how the check of its step ends.

- **Install the rule system.** Its golden cases run with the upload.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/plugins/cracked-bell
answer /"status": "(imported|unchanged)"/
```

- **Over the statements of the server.** The browser passes the check, the server does not finish it.

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Cracked Bell (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Tilda Toll"
click button "Next"
see h2 "Ringing"
click radio "Long peal"
click button "Next"
see h2 "Review"
click button "Finish"
see text "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input. Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot server-statements
reload
see h2 "Review"
text region "Ringing" "Long peal"
see h1 "Tilda Toll"
graphql { myCharacters { id name } }
keep tilda myCharacters "Tilda Toll" id
graphql { character(id: "<tilda>") { status draft { stepId state } } }
answer /"status": "DRAFT"/
answer /create#chime[^}]+long/
```

- **The answer of GraphQL** has the code and the plugin, and not the reason.

```steps player
refused "could not finish the check" graphql mutation { completeCharacterWorkflow(input: { id: "<tilda>" }) { errors { ... on Error { message } } } }
answer /RULE_PLUGIN_FAILED/
answer /"version": "1\.0\.0"/
answer /Gesprungene Glocke/
lacks /exceeded|statements|recursion|memory|time limit/
```

- **Over the memory of the server.**

```steps player
click button "Back"
click radio "Heavy bronze"
click button "Next"
see h2 "Review"
click button "Finish"
see text "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input. Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot server-memory
reload
see h2 "Review"
text region "Ringing" "Heavy bronze"
gone text "could not finish the check"
```

- **Over the recursion of the server.**

```steps player
click button "Back"
click radio "Echo in the well"
click button "Next"
see h2 "Review"
click button "Finish"
see text "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input. Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot server-recursion
reload
see h2 "Review"
text region "Ringing" "Echo in the well"
gone text "could not finish the check"
```

- **No end in the browser.** The worker of the app stops the plugin, so nothing reaches the server.

```steps player
click button "Back"
click radio "Endless ringing"
click button "Next"
see h2 "Review"
click button "Finish"
see text "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input. Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot browser-runner
reload
see h2 "Review"
text region "Ringing" "Endless ringing"
gone text "could not finish the check"
graphql { character(id: "<tilda>") { status draft { state } } }
answer /"status": "DRAFT"/
answer /endless/
```

- **A refusal on purpose** reads as the server wrote it. The draft is finished elsewhere while the window still shows it.

```steps player
click button "Back"
click radio "One soft stroke"
click button "Next"
see h2 "Review"
see text ="Saved"
settle
graphql mutation { completeCharacterWorkflow(input: { id: "<tilda>" }) { character { status } errors { ... on Error { message } } } }
click button "Finish"
see text "This character has no open workflow."
gone text "could not finish the check"
gone text "Something went wrong"
shot refusal
```

- **Change a choice, over a limit of the server.** The dialog keeps no draft and says nothing about one.

```steps player
goto /characters
click link ="Tilda Toll"
see h1 "Tilda Toll"
click button ="Change Chime"
see dialog "Change Chime"
click in dialog "Change Chime" radio "Echo in the well"
click in dialog "Change Chime" button "Save"
text dialog "Change Chime" "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input."
gone text "Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
gone text "changeCharacterChoice"
shot dialog-server
click in dialog "Change Chime" button "Cancel"
gone dialog "Change Chime"
```

- **Change a choice, no end in the browser.**

```steps player
click button ="Change Chime"
click in dialog "Change Chime" radio "Endless ringing"
click in dialog "Change Chime" button "Save"
text dialog "Change Chime" "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input."
gone text "Your draft is kept."
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot dialog-browser
click in dialog "Change Chime" button "Cancel"
gone dialog "Change Chime"
graphql { character(id: "<tilda>") { state } }
answer /soft/
lacks /deep|endless/
```

- **Without a connection, in a toast.** The window is cut off before it starts a character. The browser logs the request that failed.

```steps player on web
signin
goto /characters
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Cracked Bell (fixture)"
settle
offline
click in dialog "New character" button "Create character"
see text "That did not work"
see text "Something went wrong. Check your connection and try again."
gone text "Failed to fetch"
gone text "No data returned"
gone text "See the error"
shot offline-toast
expect-error "ERR_INTERNET_DISCONNECTED"
online
gone text "Offline – data may be outdated"
```

- **Without a connection, at finishing.**

```steps player on web
goto /characters
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Cracked Bell (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Bodo Buoy"
click button "Next"
see h2 "Ringing"
click radio "One soft stroke"
click button "Next"
see h2 "Review"
click button "Back"
see h2 "Ringing"
click button "Next"
see h2 "Review"
see text ="Saved"
settle
offline
click button "Finish"
see text "Something went wrong. Check your connection and try again."
gone text "could not finish the check"
gone text "Failed to fetch"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
shot offline-finish
expect-error "ERR_INTERNET_DISCONNECTED"
online
gone text "Offline – data may be outdated"
```

- **In German,** also at the width of a phone.

```steps player
graphql { myCharacters { id name } }
keep bodo myCharacters "Bodo Buoy" id
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<bodo>/workflow
see h2 "Übersicht"
click button "Zurück"
click radio "Langes Geläut"
click button "Weiter"
see h2 "Übersicht"
click button "Abschliessen"
see text "Das Regel-Plugin Gesprungene Glocke (Fixture) 1.0.0 konnte die Prüfung nicht abschliessen. Es liegt nicht an deinen Eingaben. Dein Entwurf bleibt erhalten."
gone text "could not finish the check"
gone text "Unexpected Execution Error"
gone text "No data returned"
gone text "See the error"
gone text "completeCharacterWorkflow"
gone text /\bsource\b|exceeded|statements|recursion|memory|time limit/
shot german
size 390 844
see text "Das Regel-Plugin Gesprungene Glocke (Fixture) 1.0.0 konnte die Prüfung nicht abschliessen. Es liegt nicht an deinen Eingaben. Dein Entwurf bleibt erhalten."
uncut text "Das Regel-Plugin Gesprungene Glocke (Fixture) 1.0.0 konnte die Prüfung nicht abschliessen. Es liegt nicht an deinen Eingaben. Dein Entwurf bleibt erhalten."
shot german-phone
size 1440 900
reload
text region "Läuten" "Langes Geläut"
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **An agent** gets the same in English. Its rolls abort for a character that rang the bell before.

```steps player
graphql mutation { createCampaign(input: { newWorld: { kind: OWN, name: "Bell Hollow", appearance: { color: SLATE } }, kind: CAMPAIGN, name: "The cracked bell", ruleSystemId: "cracked-bell", startLevel: 1, party: { plannedPlayers: [] }, rhythm: { kind: BY_ARRANGEMENT, slots: [] }, appearance: { color: AMBER } }) { campaign { id } errors { ... on Error { message } } } }
mcp list_campaigns
keep belfry "The cracked bell" id
mcp describe_character_rolls {"campaignId":"<belfry>","character":{"systemId":"cracked-bell","level":1,"values":{},"choices":{},"entries":[]}}
refused "The rule plugin Cracked Bell (fixture) 1.0.0 could not finish the check. This is not because of your input. Nothing was changed." mcp describe_character_rolls {"campaignId":"<belfry>","character":{"systemId":"cracked-bell","level":1,"values":{"strokes":1},"choices":{},"entries":[]}}
lacks /exceeded|statements|recursion|memory|time limit/
```

## Gotchas

- The server writes the reason to its log only: `verify.ts logs server`.
- A request without a connection is logged by the browser as an error, and a drive fails on such an error. `expect-error` takes it off and
  fails when there was none.
- `The last changes are not saved yet` shows instead of the general sentence when the draft still had to be saved: a step with
  `Back` and `Next` saves at once, which a typed name alone does only after a moment.
- The review step checks the steps before it on its own. With `Endless ringing` this stops the worker of the app each time it opens.
- Not driven: the toast with the sentence of an abort at `Roll` on a pool of dice, because `cracked-bell` has no such pool, and an abort that
  is absorbed, such as a calculation, which the tests of the server cover.
