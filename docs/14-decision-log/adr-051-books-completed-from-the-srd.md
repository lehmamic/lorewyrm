# ADR-051: Complete a book entry with the parts of the SRD

## Status

Accepted

## Context

ADR-040 chooses exactly one layer per entry. A book that brings only what differs, for example a text without a German translation or a stat
block without its choices, then hides what the SRD has. Readers lost names, texts, pictures and rules by opening a book.

We rejected copying the missing parts into the packs, because a copy gets stale and mixes free text into licensed packs. We rejected merging
inside lists and objects, because nobody can tell afterwards which rules apply. We rejected completing from book to book, because one book would
then show parts of another one.

## Decision

We will complete the layer of a book with the whole parts it lacks from the SRD layer of the rule plugin, in one place of the domain. A part is a
language of a text, the image, a rule part or a top-level key of `data`. A pack names in `omits` what it leaves out on purpose.

## Consequences

- This changes ADR-040: a book still wins over the SRD, but part by part. The layers stay stored as they are, and the order between books stays.
- An empty list or object in a pack counts as missing. Only `omits` keeps a part empty.
- An update of the SRD can change an entry of a book and the values of characters who use it.
- The stored views for search hold completed entries, so they are written again when the SRD or a book changes.
- The CLI completes entries on its own, and shared cases keep it equal to the server.
- The view of an entry names the source of text and pictures that come from the SRD, because its license asks for it.
