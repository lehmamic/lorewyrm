# ADR-005: Model rule systems as plugins of data and JavaScript

## Status

Accepted

## Context

The tool starts with D&D 2024. Mausritter, Daggerheart and Shadowrun are planned, and later systems may come from the community. The
prototype branched on the system in pages and in the server, which does not scale. Rules must give the same result on the server
and in the client, where the character sheet needs instant feedback.

We evaluated four options:

- Everything as data with an expression language: too weak for real rules, and a language of our own to maintain.
- One implementation per system in C# and TypeScript: doubles every rule and every bug.
- Rules only on the server: every click in the sheet becomes a round trip.
- Data plus a small script that runs in both hosts. A spike measured 0.29 ms per character in Jint and 0.017 ms in a web worker.

## Decision

We will model a rule system as a plugin of declarative data and one JavaScript bundle, run by Jint on the server and by a web worker in
the client behind a versioned host API.

## Consequences

- A new system needs no change in pages or handlers. No app code may branch on a system id.
- The JSON Schema of the plugin API is a public contract. A minor version only adds, a breaking change is a new major.
- Two JavaScript engines must agree. Plugins return only integers, and the golden cases of every plugin run in both hosts.
- A plugin gets no network, time or random numbers of its own. The host passes in what it may use.
- Plugins share one worker and are not isolated from each other. Foreign plugins have to wait for a stronger sandbox.
