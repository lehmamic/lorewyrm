# ADR-049: Keep one article with a text per language

## Status

Accepted

## Context

An article had its name, texts and secrets in one language only, so a group with German and English could not read the same world in both.
All worlds so far are written in German.

We rejected an article per language, because tree, references, status, stat block and played marks would exist twice and drift apart. We rejected
a translation per field, because a page would then mix two languages without telling the reader. We rejected automatic translation, because
nobody would check what it makes of a world.

## Decision

We will keep one article with one text per language: name, aliases, short description, role, content and the texts of an NPC including the
secrets. The server chooses the text by the language in the preferences of the user, then English, then the language that exists. Everything
else belongs to the article and has no language, and existing texts become German when the server starts.

## Consequences

- Page, lists, tree, search and references agree on the language, also for agents and an older Studio, because only the server chooses.
- A language is there or missing as a whole. A half translated text shows its gaps and no other language in between.
- The app supports German and English. Another language needs no change of the data.
- The secrets of every language pass the same check as before.
- Who writes without naming a language writes in the language of the user. A tool that changes a text has to pass the language it read.
- Loot, conditions of transitions, session logs, session titles and names of campaigns stay in one language.
- During a rollout an older server reads the German text, and when it saves an article, the other languages of this article are lost.
