# ADR-008: Book licenses per user, unlocks per campaign

## Context

The content of the D&D 2024 books is licensed. There is no marketplace and probably never will be one, but the people in
a campaign should read the books their game master owns, as on D&D Beyond. Everyone else may only get the SRD. Until now
one setting (`Compendium:UnlockedSources`) opened books for everybody, and neither compendium queries nor images knew a
campaign. The rule applies wherever content appears, also in places that do not exist yet (book reader, hover, print,
assistant).

## Decision

We will let an administrator assign books to users, let game masters unlock their own books per campaign, and decide in
one place in the application layer which books are open for a request.

- **Book.** `BookId` is `<system>:<source>`, such as `dnd-2024:phb-2024`, because packs of two systems may use the same
  source id. The available books are the `book` sources of the imported packs; there is no list in the code. Open rules (`srd`) are readable
  for everyone, but cannot be assigned or unlocked and are not in the book administration.
- **License holder.** The user to whom an administrator (ADR-003) assigned the book. The assignment replaces a checkbox
  and a proof of purchase.
- **Storage.** `BookLicense` (user, book) and `BookUnlock` (campaign, book, game master) are small collections of their
  own with unique indexes. They are not fields of `User` or `Campaign`: those are saved as whole documents, so a
  concurrent save could bring a revoked book back.
- **Central check.** `ICompendiumSourceAccess` takes the campaign of the request and returns the open books. An unlock
  counts while the game master who made it still is one, still holds the license, and the book belongs to the rule system
  of the campaign. With several game masters one valid unlock is enough, and each switches only their own. Without a
  campaign only the SRD is open, except for administrators. Nothing is cached, so a revoke works with the next request.
- **Order.** The answer also says which open book wins when two define an entry differently. A game master who may unlock books may also
  order them. The order is a field of `Campaign` and holds no permission: a book in it that is not open counts for nothing
  ([ADR-040](adr-040-compendium-entries-with-layers.md)).
- **Four scopes.** Every caller names what it asks for with a `SourceScope`; there is no default.

  | Scope | Used for | Everyone | Administrator |
  |---|---|---|---|
  | `Campaign` | placing content, the state everyone shares | unlocked books | the same |
  | `Reader` | reading and searching | unlocked books, without a campaign only the SRD | all books |
  | `Character` | own characters, images | unlocked and own books | all books |
  | `OthersCharacter` | characters of someone else or without an owner | unlocked and own books | the same |

- **Administrators read everything.** They manage the books of the server, so they read all of them without an assignment
  and without a campaign. The role is read only here and where a book is unlocked. Membership is checked first: the role
  opens no campaign or world of others. What a campaign shares stays the same for them, so an administrator cannot place
  content the players cannot open either (`onlyUnlocked` for pickers).
- **The role counts only for own characters.** A game master may edit the characters of their players. With the role they
  would otherwise add content that is locked for the player and blocks the level-up. In GraphQL `onlyAssigned` asks for
  this scope, so the pickers offer only what the server accepts.
- **Unlocking by an administrator stores a license.** The role is only in the token of the administrator, so the request
  of a player cannot know it. An administrator who is game master unlocks any book of the rule system; if they do not
  have it, a normal `BookLicense` is created with the unlock. Locking keeps that license; it is visible and can be revoked
  in the admin area.
- **Losing the role.** Reading everything ends with the next token. Unlocks keep counting, because they rest on the stored
  license. To close them, another administrator revokes the books.
- **Own books for characters.** A request for a character also opens the books assigned to the caller, with and without a
  campaign (`SourceScope.Character`, in GraphQL `includeOwnBooks`). NPCs, encounters and links use the unlocks only, so a
  game master cannot place content the players cannot open. The licenses of the caller count, never those of the owner
  of a character.
- **Revoking keeps the unlocks.** They do not count without the license, and assigning the book again restores the
  campaigns.
- **Search** filters in the database by the open books, so locked entries are neither found nor counted. By id a locked
  entry returns its name and sources only.
- **Images** of books need the campaign in the URL, or a license of the caller. They are sent with `private, no-cache` and an ETag, and the check runs
  before a 304. Covers and SRD images keep the immutable cache of ADR-004.

## Status

Accepted

## Consequences

- An architecture test fails when a use case reads the compendium without `ICompendiumSourceAccess`.
- A request in a campaign costs up to three small indexed reads more. `resolvedRolls` repeats them per entry.
- `CompendiumEntry.id` is the same in every campaign, but its content is not. A client with a normalized store (Relay)
  would mix the open entry of one campaign with the locked one of another. The compendium UI needs a store key per
  campaign and must drop its entries after an unlock or a lock.
- A browser that already shows a page keeps showing it until it asks again; the server cannot take back what it sent.
- A search finds only names of open sources, because each source has its own search text ([ADR-040](adr-040-compendium-entries-with-layers.md)).
  Before, it could match the name of a closed book.
- MCP and the local agents use the same use cases, so the agent of an administrator reads every book too.
- An administrator sees books the players of a campaign do not see. The settings of the campaign show what is open.
- A request of an administrator reads the list of content packs once more.
- Local setups assign and unlock the books once; the global switch is gone, because it would bypass the license.
