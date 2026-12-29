# ADR-013: Let characters belong to users, not to campaigns

## Status

Accepted

## Context

A character was bound to one campaign for life. Players keep characters across campaigns, characters die or retire, and game masters
prepare characters for players who have not joined yet. A character needs a rule system to exist, but not a campaign.

## Decision

We will let a character belong to a user and a rule system. A campaign is an assignment, one at a time.

## Consequences

- The owner keeps the character when they leave the campaign or it is deleted. Game masters have access only while it is assigned to
  their campaign.
- Reading and changing are separate rights. While a character is assigned to a campaign, everybody who plays there reads it, and only
  its owner and the game masters change it. Drafts, an open workflow and the notes of the player stay with the owner and the game masters.
- A character without an owner belongs to its campaign and cannot leave it. Only the game masters see it.
- Giving a character to someone else creates a copy.
- A character built with a newer major of the rule plugin can meet a campaign on an older one. This case has no conversion.
