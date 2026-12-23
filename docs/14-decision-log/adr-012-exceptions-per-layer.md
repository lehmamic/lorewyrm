# ADR-012: Exceptions per layer

## Context

`DomainException` stands for a violated rule of the domain, but the application layer, the infrastructure and the
server threw it as well: for malformed input, for references that do not exist, for conflicts with stored data. It was
the only exception that reached the client as a readable message. So the type said nothing about what went wrong, and
rules of the domain ended up in handlers without anybody noticing.

## Decision

We will let each layer throw its own exceptions and translate them to clients in one place.

- **Domain:** `DomainException`, and only there. Its constructor is `internal`, so the compiler refuses it everywhere
  else. An architecture test keeps the constructor internal and the domain without friend assemblies among the layers.
- **Application:** exceptions with a message for the client derive from `UseCaseException`:

  | Exception | Meaning |
  |---|---|
  | `InvalidInputException` | The request is malformed, out of range or contradictory, whatever is stored |
  | `ReferenceNotFoundException` | The input refers to something that is missing or not available |
  | `ConflictException` | The stored state does not allow it, and no single aggregate can decide that |
  | `RulePluginMissingException`, `CharacterIncompleteException`, `ConcurrentChangeException` | One specific case each |

  A specific exception pays off when it carries data, when several places throw it or when a caller may react to it.
  Otherwise one of the three general ones is enough.
- `ResourceNotFoundException` and `AccessDeniedException` stay as they are (ADR-003): they are about the resource the
  request addresses, not about its input. `ContentPackRejectedException`, `RulePluginRejectedException`,
  `PackageRejectedException` (422) and `PackageConflictException` (409) list the problems of a package and do not derive from
  `UseCaseException`: only the upload endpoint translates them.
- **Infrastructure and server** throw the exceptions of the application layer, for example for a stale version or an
  invalid cursor.
- **Where does a rule belong?** When an aggregate can decide with what the handler passes in, the rule lives in the
  domain. The handler only loads what the rule needs: `World.Delete` takes the number of campaigns, `Campaign.Restore`
  the world, `BookUnlock.Create` the licenses.
- **Translation:** `ClientErrors` in the server maps an exception to a kind and a message. `ClientErrorFilter` turns the
  kind into the codes `NOT_FOUND`, `FORBIDDEN` and `INVALID`, `McpErrors` into the text of a tool error. In mutations
  `ValidationError` brings the message into the payload.

## Status

Accepted

## Consequences

- Messages and error codes stay as they were, the GraphQL schema does not change.
- Hot Chocolate compares the exact exception type with the constructor parameters of `ValidationError`. A constructor
  for `UseCaseException` would never match, and the error would leave the payload. Every new `UseCaseException`
  therefore needs its own constructor there; `ValidationErrorTests` fails when one is missing.
- A test outside the domain cannot create a `DomainException`. It triggers a real rule instead.
- A separate code such as `CONFLICT` is possible later without touching the use cases.
