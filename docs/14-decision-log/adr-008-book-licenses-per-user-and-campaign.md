# ADR-008: License books per user and unlock them per campaign

## Status

Accepted

## Context

The content of the D&D 2024 books is licensed. The people in a campaign should read the books their game master owns, as on D&D
Beyond, and everyone else may only get the free SRD. One global setting opened books for everybody. The rule applies wherever
content appears: compendium, reader, links, print, images and agents.

## Decision

We will let an administrator assign books to users and game masters unlock their own books per campaign. One service in the application
layer, `ICompendiumSourceAccess`, decides which books are open for a request.

## Consequences

- An architecture test fails when a use case reads the compendium without `ICompendiumSourceAccess`.
- An unlock counts only while the game master holds the license. Nothing is cached on the server, so a revoke works with the next request.
- The same entry has other content in another campaign. Clients must not share it between campaigns in their store.
- Every request in a campaign costs a few more indexed reads.
- Outside campaigns administrators read every book, and so do their agents. In a campaign they read what is unlocked there, like everybody
  else. Only for an own character the books of its owner count as well.
