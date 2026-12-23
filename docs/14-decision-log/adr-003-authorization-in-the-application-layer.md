# ADR-003: Authorization in the application layer

## Context

Roles in the DM Tool belong to a context, not to an account: in a campaign a user is a game master (a campaign can
have several) or a player, in a world the owner, a contributor or a reader (ADR-029). The same person can lead one campaign and play in
another. GraphQL for the web app and the Studio and MCP for agents reach the same use cases, so a check that lives in
a resolver or an endpoint would have to be repeated for every entry point, and one missing check leaks a campaign.
Game masters keep secrets (NPC secrets, plot, DM notes) that players must never receive, not even in a field the UI
hides.

The login comes from Keycloak, but every later feature needs a stable id of its own for the user (ADR-009 of World
Builder).

## Decision

We will decide permissions in the domain, check them in one policy in the application layer, and enforce its use with
architecture tests.

- The first authenticated request creates a `User` linked by the Keycloak `sub` (`UserProvisioningMiddleware` sends
  `ProvisionUserCommand`; a unique index on `subject` settles concurrent first logins). `ICurrentUser.Id` returns its
  `UserId`.
- `CampaignMembers` and `WorldMembers` are value objects in the domain. They hold the roles, their invariants (at
  least one game master, exactly one owner, one role per user) and which role grants which `CampaignPermission` or
  `WorldPermission`. The campaign and world aggregates hold them.
- `IAuthorizationPolicy` is the only place a handler asks whether the current user may do something. A non-member
  gets `ResourceNotFoundException`, so an id does not reveal that the campaign exists; a member without the
  permission gets `AccessDeniedException`. GraphQL maps them to the codes `NOT_FOUND` and `FORBIDDEN`, MCP to a tool
  error ("Not found: …", "Not allowed: …").
- Two roles are global. The first is the Keycloak realm role `administrator`, for actions on the whole installation such as uploading
  content packs and assigning books (ADR-008). The server reads it from the token (`ICurrentUser.IsAdministrator`), a handler asks
  `IAuthorizationPolicy.EnsureAdministrator()`; `IsAdministrator` only tells the viewer what to show. The role gives no
  access to campaigns or worlds. It opens all books for reading, decided only in `ICompendiumSourceAccess` (ADR-008).
  The second is `package-publisher` for the service account of CI: it adds only the upload of packages, which asks
  `IAuthorizationPolicy.EnsurePackagePublisher()`. Administrators pass that check too. Installing a rule plugin asks it again; only
  the start of the server installs without a user, and only the bundles it ships. Apart from the upload, the service account has
  the rights of an ordinary user: it can create own data, but has no access to the data of others or to administration.
- A secret field is a `GameMasterSecret<T>`. It reaches a response only through `IAuthorizationPolicy.Reveal`, which
  returns `null` for everyone but game masters.
- Every handler takes `IAuthorizationPolicy` or is marked with `[AllowWithoutResourceAuthorization(reason)]` when it
  only touches the caller's own data. Architecture tests check this, and that neither responses nor the server
  carry an unrevealed `GameMasterSecret<T>`.

## Status

Accepted

## Consequences

- GraphQL and MCP get the same rules without code of their own; an agent can do exactly what its user can do.
- The architecture test proves that a handler uses the policy, not that it checks the right resource. Reviews still
  look at that.
- Provisioning costs one MongoDB read per authenticated request. Caching `sub` → `UserId` is possible later.
- Campaign and world aggregates (task 05) and member management (task 06) reuse the membership value objects instead
  of a role model of their own.
