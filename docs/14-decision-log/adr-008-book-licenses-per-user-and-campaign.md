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
  source id. The available books are the `book` sources of the imported packs; there is no list in the code.
- **License holder.** The user to whom an administrator (ADR-003) assigned the book. The assignment replaces a checkbox
  and a proof of purchase.
- **Storage.** `BookLicense` (user, book) and `BookUnlock` (campaign, book, game master) are small collections of their
  own with unique indexes. They are not fields of `User` or `Campaign`: those are saved as whole documents, so a
  concurrent save could bring a revoked book back.
- **Central check.** `ICompendiumSourceAccess` takes the campaign of the request and returns the open books. An unlock
  counts while the game master who made it still is one, still holds the license, and the book belongs to the rule system
  of the campaign. With several game masters one valid unlock is enough, and each switches only their own. Without a
  campaign only the SRD is open. Nothing is cached, so a revoke works with the next request.
- **Own books for characters.** A request for a character also opens the books assigned to the caller, with and without a
  campaign. The caller asks for it with `includeOwnBooks`, and every use case decides. NPCs, encounters, links and the
  compendium of a campaign use the unlocks only, so a game master cannot place content the players cannot open. The
  licenses of the caller count, never those of the owner of a character, and being an administrator opens nothing.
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
- The search text of an open SRD entry contains the names of its book variants, so a search can match a name that is not
  shown. No book text is exposed.
- Local setups assign and unlock the books once; the global switch is gone, because it would bypass the license.
