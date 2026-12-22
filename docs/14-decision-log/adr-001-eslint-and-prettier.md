# ADR-001: ESLint checks, Prettier formats

## Context

Up to now only `tsc` checked the TypeScript code. There was no linter and no formatter:

- Nothing kept the style together: quotes, line length and the order of imports depended on who wrote the file.
- Mistakes the compiler lets through stayed unseen: a promise nobody waits for loses its error, unused imports and
  variables pile up, a hook misses a dependency.
- Agents write much of the code. They keep to rules a tool checks, not to rules people remember.

The rules that need types (`no-floating-promises`, `no-misused-promises`) exist only in typescript-eslint, which reads
the types through the TypeScript API. TypeScript 7, the Go version the repo builds with, has no such API yet, and
typescript-eslint supports TypeScript up to 6.0. The same setup runs in Ibis Studio (its ADR-007).

## Decision

We check and format the TypeScript side (`src/web`, `src/studio`, `src/packages/*`, `tooling/`, the root config files)
with two tools, each with its own job:

- **Prettier formats** every code and config file: single quotes (`singleQuote: true`), trailing commas wherever they
  are allowed (`trailingComma: "all"`), 120 characters per line (`.prettierrc.json`). Markdown, `prototype/`,
  `infrastructure/`, the .NET projects and `src/schema.graphql` (written by the server and compared byte by byte by
  `GraphQLSchemaTests`) stay as they are (`.prettierignore`). `npm run format` writes, `npm run format:check` checks.
- **ESLint checks** with typescript-eslint, including the typed rules (`eslint.config.js`, flat config).
  `eslint-config-prettier` comes last, so ESLint never argues with Prettier about layout. Among the rules:
  - `max-classes-per-file: 1` (tests may keep small helper classes together);
  - no unused variables or imports (a name that starts with `_` may stay unused);
  - `no-floating-promises` and `no-misused-promises`: a promise is awaited, or `void` in front says "fire and forget"
    on purpose. React event handlers may be `async` (`checksVoidReturn.attributes: false`);
  - the React hooks rules `rules-of-hooks` and `exhaustive-deps` in all React code. An effect that runs on purpose
    only for some values says why, in an `eslint-disable-next-line … -- <why>` above its dependency list. The React
    Compiler rules of `eslint-plugin-react-hooks` are not enabled;
  - imports sorted by `eslint-plugin-simple-import-sort` in groups with a blank line between: side effects, `node:`,
    packages, our own `@lorewyrm/*` packages, relative files. `npm run lint:fix` sorts them.
- **Type information** comes from the explicit list of tsconfig files in `eslint.config.js`. The root `tsconfig.json`
  covers `lingui.config.ts` and `tooling/`. `npm run lint` compiles the Relay artifacts first, because without
  `__generated__/` the typed rules see `any`.
- **TypeScript 6 for ESLint, TypeScript 7 for the type check.** The package `typescript` is 6.0 (for typescript-eslint
  and the editor); `typescript-7` is TypeScript 7 under another name, and `npm run typecheck` runs its `tsc`
  explicitly. When typescript-eslint supports TypeScript 7, `typescript` becomes 7 again and `typescript-7` goes away.
- CI (`.github/workflows/build.yml`) runs `typecheck`, `lint`, `format:check` and `test` on every pull request. The
  one commit that formatted everything is listed in `.git-blame-ignore-revs`, so `git blame` shows who really wrote a
  line.

## Status

Accepted (2026-12-10)

## Consequences

- One style everywhere. Nobody discusses quotes or line breaks; reviews look at what the code does.
- A lost promise, an unused import, a missing hook dependency or a second class fails the build instead of slipping in.
- Two TypeScript versions are installed, and both ship a `tsc` bin; scripts call `typescript-7/bin/tsc` by path. In
  rare cases the two versions could see a type differently; the type check (TypeScript 7) decides.
- The typed rules make `npm run lint` take about 10 seconds.
- A check that reads source text (such as `tokens.test.ts`) must not depend on layout: Prettier may break any line.
- The formatting commit must reach `main` with its own hash, so the pull request that brings it is merged with a merge
  commit, not squashed.
- Before every commit: `npm run lint` and `npm run format` (see `AGENTS.md`).
