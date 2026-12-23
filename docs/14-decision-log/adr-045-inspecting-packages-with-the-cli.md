# ADR-045: Inspecting packages with the CLI

## Context

Nobody could see what a rule plugin or content pack contains without reading its JSON files: whether the SRD is complete, whether a book pack has every
spell, what changed between two versions. Packages are also developed outside this repository, and packs may hold book content that must
not be published.

| Option | For | Against |
|---|---|---|
| Command of the CLI with an HTML report | Works before an upload, offline and in every repository. Reuses the loaders and checks of the CLI. A local file stays private | No permanent page in the app, reading installed books needs a sign-in |
| Admin view in the web app | Always shows what is installed | Only after an upload, needs a new API, knows no reference list, and the stored data has lost `untranslated` and variants |
| Page in the plugin dev tooling | Close to the development of a plugin | There is no such UI. It would need a server and not help with packs |

## Decision

We will write a self-contained HTML report with `lorewyrm inspect`. `plugin dev --inspect` writes the same report after every green build.

- **No rule system in the CLI.** Relations come from the contract: grants, choices with a filter, and keys in `data` that are named like an
  entry type (`class`, `classes`).
- **A view, not a check.** The exit code is 0 also with gaps. Gaps are errors, hints may be on purpose, and both have an icon and a text.
- **Three comparisons.** A list of names (`--reference`), another package, or the version on a server (`--compare`).
- **Private by default.** The report goes to a temporary folder, holds names and ids but no descriptions, and warns when a source is a book.
- **Safe to open.** Every value is escaped, and a content security policy allows only the style and script of the report.
- **Tokens of the design system.** The CLI may import the CSS files in `design-system/src/tokens/`, nothing else of it.

## Status

Accepted

## Consequences

- The options are a public contract, the HTML is not.
- Inspecting a plugin runs its golden cases and so its code, with the rights of the user. A package it is only compared with runs no code.
- The API returns no `untranslated`, variants, images and book text, so a comparison with an installed pack leaves them out and says so.
- Only an `administrator` reads every book. `package-publisher` can compare plugins and packs without books.
- A relation a plugin expresses in another way than the convention for `data` does not show up.
