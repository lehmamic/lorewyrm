# ADR-029: Inherited world members

## Context

People who join a campaign want to see its world. Until now the owner had to invite them to the world as well, and could
only make them contributors, who also write. Campaign and world are two documents, and the server uses no transactions.

## Decision

We will derive the membership of a world from its campaigns instead of storing it.

- **Every member of a live campaign is a reader of its world**, player or game master. A reader only has
  `WorldPermission.View`.
- **Derived on every read.** `MongoWorldRepository` loads the members of the live campaigns together with the worlds, in one
  query per call. The world document holds only the owner, contributors and direct readers.
- **One role per person.** The owner comes first, then a direct role, then the inherited one.
- **A role set by the owner is direct.** `changeWorldMemberRole` stores the person on the world, so they stay when they leave
  the campaigns. Removing a direct member who still plays in a campaign makes them inherited again.
- **Starting a campaign in a world needs `EditContent`.** Otherwise a reader could keep the access with a campaign of their
  own.
- **The member list names only campaigns the viewer may see.** The owner sees all of them.

## Status

Accepted

## Consequences

- Accepting, removing, deleting and undoing in a campaign change the access to the world without code of their own, and a
  failed second write cannot leave them apart.
- Existing data needs no migration.
- Every load of a world costs one more indexed query.
- Players read only the published articles of the world wiki ([ADR-034](adr-034-published-articles-are-what-players-see.md)),
  but still the setting notes. Secrets belong into a campaign, where the role in that campaign decides (`GameMasterSecret`). A game master of one campaign does not see the secrets of another one.
- An inherited member cannot be removed from the world, only from the campaign.
