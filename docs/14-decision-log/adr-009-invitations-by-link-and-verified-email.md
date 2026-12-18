# ADR-009: Invitations by link and verified email

## Context

A game master invites people to a campaign, and a world owner invites contributors, often before they have an account.
All they know is a name or an email. Mail can fail or be missing, so an invitation has to work without one. An
invitation also grants access, so nobody may get in by claiming an address that is not theirs.

## Decision

We will store open invitations in the campaign or world aggregate and identify each one by a secret token that becomes
a link.

- An invitation is for a known user, an email or a plain name. It has a random token of 256 bits. The link
  `/invitations/<token>` is copied by the inviter and sent through any channel.
- An invitation for an email or a name can be accepted by whoever holds the link. An invitation for a known user can
  be accepted by that user only.
- An invitation shows up on the dashboard without the link when it is for the user, or for the email of their token
  and Keycloak marks that email as verified (`email_verified`). An unverified email never matches.
- Accepting and declining always go by token and remove the invitation. An unknown, used or withdrawn token and an
  invitation for someone else look the same: no invitation.
- Accepting an invitation and removing a member close every other open or withdrawn invitation for that user or their
  email, so a leftover one does not let a removed person back in. Accepting closes invitations by email only if that
  email is verified. Invitations by plain name stay, because nobody knows whom they are for.
- The token is visible only to members who may manage members.
- Removing a member and withdrawing an invitation take effect at once. The removed entry stays in the aggregate for ten
  minutes, so undo restores exactly what was there.

## Status

Accepted

## Consequences

- Invitations work without mail. An invitation for an email also sends the same link by mail, see
  [ADR-018](adr-018-mail-through-an-outbox-and-smtp.md).
- A forwarded link for an email or a name lets another person in. The invite form says so, and the member list shows
  who joined.
- People with an unverified email need the link, the dashboard shows them nothing.
- Invitations are part of the aggregate, so one write changes member and invitation together. The number of open
  invitations is limited to 50.
- Suggestions for people to invite come from shared campaigns and worlds and carry only names, never emails.
