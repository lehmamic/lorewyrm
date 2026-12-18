# ADR-007: Import through the API with source keys

## Context

We want to build and test with real content: the Elarion wiki (Markdown with frontmatter) and the campaigns of the
prototype (JSON). The import has to be repeatable while the sources still change, must cover new types later, and
private content must not end up in this repository.

## Decision

We will import with a command line tool that signs in as the user and calls the GraphQL endpoint.

- **No server-side seeder.** The tool uses the same mutations as the app, so authorization and domain rules apply and
  production needs no special path. Local development and the integration test use the same command with the invented
  files in `seed/`.
- **Source key.** `Article.SourceKey` is optional, set only on creation and unique among the live articles of a world or
  campaign. The handlers for creating and restoring check this, not a unique index: a deleted article may keep its key,
  and the next import creates a new one. Restoring the old one is then rejected. Old documents load without a key.
- **The source wins.** A changed article is overwritten, an article missing in the source is only reported, and nothing
  is ever deleted.
- **One importer per type** in an ordered list, with a shared sync for everything that is an article.

## Consequences

- Edits to imported articles in DM Tool are lost on the next import if they differ from the source. `--dry-run` shows them.
- A moved file becomes a new article, and an article deleted in DM Tool comes back.
- A first import sends two requests per article. There is no transaction; a second run completes an interrupted one.
- Two imports at the same time could create the same key twice. The next run stops and names the article.
- Worlds and campaigns have no source key. They are found by name, so renaming one makes the next run create a new one.
