# ADR-003: Check authorization in the application layer

## Status

Accepted

## Context

Roles belong to a context, not to an account: the same person leads one campaign and plays in another. The web app, the Studio
and agents reach the same use cases over GraphQL and MCP. A check in a resolver or endpoint would have to be repeated for every entry
point, and one missing check leaks a campaign.

Game masters also keep secrets that players must never receive, not even in a field the UI hides.

## Decision

We will decide permissions in the domain and check them in every use case through one policy, `IAuthorizationPolicy`. Secret fields are
typed as `GameMasterSecret<T>` and leave the application layer only through that policy.

## Consequences

- GraphQL and MCP get the same rules without code of their own. An agent can do exactly what its user can do.
- Architecture tests fail when a handler does not take the policy or a response carries an unrevealed secret. They do not prove that a
  handler checks the right resource, so reviews still have to.
- A resource the user may not see is reported as not found, so an id does not reveal that it exists.
- Only actions on the whole installation use global Keycloak roles. They give no access to the campaigns of others.
