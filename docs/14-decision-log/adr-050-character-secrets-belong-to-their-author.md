# ADR-050: Keep character secrets apart from the character and with their author

## Status

Accepted

## Context

Players want to record something on their character that the game master does not know yet, and to reveal it later. Everything on a character is
open to the game masters of its campaign, including the notes, and every change raises its version and the time of its last change. A
character also moves: it changes campaigns, gets another owner and is copied.

Options were a part of the document of the character, a part of the values of the rule plugin, or an aggregate of its own. Encrypting the texts
in the database was considered too.

## Decision

We will store each secret as an unencrypted aggregate of its own that belongs to the person who wrote it, not to the character. Only its author
reads it, until the author releases it to the game masters of the current campaign.

## Consequences

- A release is bound to the assignment of the character to the campaign, not to the campaign alone.
- A private secret leaves no trace on the character, neither in its version nor in the time of its last change. Whoever may not read it does not
  learn that it exists.
- Rule plugins never get secrets, so they work with every rule system. MCP, search, print and the overview of used compendium entries do not
  know them either. Each of these needs a decision of its own before it may.
- A new owner gets no private secrets. What was released stays readable for the game masters while the character stays in the campaign.
- Only the owner copies secrets with a character, and the copies are private. Leaving or changing the campaign makes all of them private.
- When a character is deleted, its secrets expire together with it.
- Fellow players never see secrets. Administrators have no way to them in the app, but whoever can read the database can read the texts.
- A use case that moves a character has to end the releases itself, because there are no transactions. It does so before it saves the
  character, so that a failure in between leaves secrets private.
