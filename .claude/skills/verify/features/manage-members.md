# Change and remove members

A game master makes a player a second game master or removes them. An invited person can say no.

## Sub-features

- `invite-from-dashboard` shows an invitation without the mail.
- `invite-decline` ends it.
- `member-role` changes what a member may do.
- `member-readonly` shows players the list only.
- `member-remove-undo` removes and restores a member.

## How to get to it (user POV)

- Campaign, `Members` in `Campaign modes`.
- Command bar: `Go to campaign members`.
- Invited person: section `Invitations` on the dashboard, or the mail.

## Driving it with verify.ts

Preconditions: a fresh launch. The journey creates a world and a campaign of its own over MCP.

- **Create** the data and invite.

```steps gm
mcp create_world {"kind":"Own","name":"Corrin"}
keep corrin id
mcp create_campaign {"worldId":"<corrin>","name":"The Salt Ledger","ruleSystemId":"dnd-2024"}
keep ledger id
mcp invite_to_campaign {"campaignId":"<ledger>","email":"player@verify.example","locale":"en"}
```

- **Decline.**

```steps player
signin
see in region "Invitations" group "Invitation to The Salt Ledger"
click button "Decline the invitation to The Salt Ledger"
gone group "Invitation to The Salt Ledger"
reload
settle
gone group "Invitation to The Salt Ledger"
```

- **Invite again.** The first invitation is gone.

```steps gm
signin
click in region "I lead" link /^The Salt Ledger/
click in navigation "Campaign modes" link "Members"
see h1 "Members"
see text "No open invitations"
click button "Name or email"
type "player@verify.example"
click option "Invite player@verify.example"
click in region "Invite" button ="Invite"
see in region "Open invitations" text "player@verify.example"
```

- **Accept** on the dashboard. A player changes nobody.

```steps player
goto /
click button "Accept the invitation to The Salt Ledger"
see h1 "The Salt Ledger"
gone link "Campaign settings"
gone in navigation "Campaign modes" link "Plan"
click in navigation "Campaign modes" link "Members"
text list "Members" "Greta Gamemaster"
gone combobox /^Role of/
gone button /^Remove/
```

- **Make the player a game master.**

```steps gm
reload
click combobox "Role of Paul Player"
click option "Game master"
text combobox "Role of Paul Player" "Game master"
settle
reload
text combobox "Role of Paul Player" "Game master"
shot co-game-master
```

- **The new game master** has the reduced navigation no longer.

```steps player
reload
see in navigation "Campaign modes" link "Plan"
mcp get_campaign {"campaignId":"<ledger>"}
answer /"viewerRole": "GameMaster"/
```

- **Remove the member,** take that back and remove them again.

```steps gm
click button "Remove Paul Player"
gone button "Remove Paul Player"
click button "Undo"
see button "Remove Paul Player"
settle
reload
click button "Remove Paul Player"
gone button "Remove Paul Player"
settle
reload
see list "Members"
gone button "Remove Paul Player"
```

- **Proof.** Campaign and world are gone for them.

```steps player
reload
see h1 "Not found"
refused "Not found" mcp get_campaign {"campaignId":"<ledger>"}
refused "Not found" mcp get_world {"worldId":"<corrin>"}
```

## Gotchas

- `Role` alone also matches `Role of …`. The field of the invitation is `="Role"`.
- A changed role offers `Undo` as well. `reload` before you rely on the one of a removal.
- The page offers nobody controls for themselves.
- A member of a campaign can read its world. That ends with the membership, except for a direct member of the world or of another campaign in it.
