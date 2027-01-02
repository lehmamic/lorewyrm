# Invite players

A game master invites a person by email. The person gets a mail with a link, accepts, and is a player of the campaign who sees no preparation.

## Sub-features

- `invite-send` creates an open invitation, as `Player` or `Game master`, and sends a mail to an email address. An invitation by name sends none,
  its link is passed on with `Copy link for <name>`.
- `invite-accept` shows who invites to what and makes the person a member.
- `invite-permissions` gives a player the reduced navigation without `Plan`.
- `invite-withdraw` ends an open invitation and offers `Undo`.
- `invite-known` offers in `Name or email` only the people who share a campaign or world with the inviter. An administrator is offered every user.

## How to get to it (user POV)

- Game master: campaign, `Members` in the navigation `Campaign modes`, or `Invite players` under "Next steps" of the overview.
- Invited person: the link in the mail, or the same link copied with `Copy link for <email>`.
- Invited person without the mail: section `Invitations` on the dashboard, see `manage-members.md`.
- Command bar: `Go to campaign members`.
- Worlds have a similar page: see `manage-world.md`.

## Driving it with verify.ts

Preconditions: a fresh launch. `player` is no member of `The Dimming Lamps` yet.

- **Known people.** `player` signs in once and so becomes a user. The game master does not know `player` yet. The administrator knows
  everyone.

```steps player on web
signin
```

```steps gm
graphql { knownPeople { displayName } }
lacks "Paul Player"
```

```steps admin
graphql { knownPeople { displayName } }
answer "Paul Player"
answer "Greta Gamemaster"
lacks "Ada Admin"
```

- **Send the invitation.** It is listed as open.

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Members"
see h1 "Members"
click button "Name or email"
type "player@verify.example"
click option "Invite player@verify.example"
click in region "Invite" button ="Invite"
see in region "Open invitations" text "player@verify.example"
shot invited
```

- **Accept it from the mail.** `mail` waits for the mail in Mailpit, prints it into the transcript and opens its link.

```steps player on web
signin
gone link /The Dimming Lamps/
mail "The Dimming Lamps"
see h1 "Invitation"
text group "Invitation to The Dimming Lamps" "Greta Gamemaster invites you to play in this campaign."
shot invitation
click button "Accept the invitation to The Dimming Lamps"
see h1 "The Dimming Lamps"
see in navigation "Campaign modes" link "Articles"
gone in navigation "Campaign modes" link "Plan"
shot joined
```

- **Proof.** The game master sees the new member and no open invitation.

```steps gm
reload
text list "Members" "Paul Player"
see text "No open invitations"
shot members
```

- **Withdraw another invitation.** It leaves the list.

```steps gm
click button "Name or email"
type "nobody@verify.example"
click option "Invite nobody@verify.example"
click in region "Invite" button ="Invite"
click button "Withdraw the invitation for nobody@verify.example"
see text "No open invitations"
```

- **Known after joining.** The game master now knows `player`.

```steps gm
graphql { knownPeople { displayName } }
answer "Paul Player"
```

- **Stored.** The player gets the campaign from the API, but no right to manage it and no email of others.

```steps player
graphql { myCampaigns { name membership { viewerCanManage members { displayName email } } } }
answer "The Dimming Lamps"
answer "\"viewerCanManage\": false"
lacks "gm@verify.example"
```

## Gotchas

- `mail` opens the newest mail to the signed-in person whose subject contains the text. Mail goes through an outbox, so it arrives a moment later.
- The journey makes `player` a member. It cannot run twice on one launch.
- Withdrawing asks for no confirmation. It happens at once and offers `Undo` in a toast.
- Not driven: an invitation by name or as `Game master`, and the `Undo` of a withdrawal.
