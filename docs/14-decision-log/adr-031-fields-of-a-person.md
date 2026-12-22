# ADR-031: Fields of a person and data migrations

## Context

The reference fields of a person were unclear: `residence` and `affiliation` said less than they meant, and a role needed
an article of its own. Renaming them touches stored documents, an installed Studio that lags behind, and old pods that run next
to new ones during a rollout. The API cannot tell the version of a client, and an old client sends back only the
references it knows, so a name it does not know would be deleted by its next save.

## Decision

- **`residence` is `location`, `affiliation` is `faction`**, with the same target categories. `ArticleReferenceFields` holds
  the only map of former names; input, API output and persistence use it.
- **The role is free text on `Article`**, up to 200 characters, only for a `Person`. It is not in `NpcDetails`, because
  people of a world have none ([ADR-017](adr-017-npcs-are-articles.md)).
- **Input takes the former names.** The current name wins when both are sent. A `role` reference becomes the name of its
  target as text; a sent `role` text wins. A left out role stays, an empty one is removed.
- **GraphQL returns both names** in `Article.references` and in `NpcSummary` (former ones deprecated there). MCP returns
  only the current ones, because agents have no fixed old client.
- **Documents store both names**, so old pods and a rollback keep working. Loading merges them.
- **Migrations run at every start** of the server, after the indexes, as an idempotent `ICollectionMigration`. There is
  no job and no record of completed migrations: an old pod can write the old shape after the first run. A write only
  matches the version it has read, so it never overwrites a parallel save.
- **A role reference without a text is also resolved on read**, so nothing is missing until the next migration.
- **A role taken from an article stays as hidden as that article.** The article is kept as `Article.RoleSource`, stored in the
  former `role` reference and never returned. Game masters always see the role. Players see it only when they may see the
  article, until a game master changes the role in the new editor or a client sends it as text; that removes the source. The
  editor sends the role only when it was changed.

## Status

Accepted

## Consequences

- Contract step, once no client uses the former names (a minimum version of the Studio): remove the former names from
  `ArticleReferenceFields`, the documents, `Article.references` and `NpcSummary`, the resolving of roles on read and
  `ArticleFieldMigration`. The `role` reference in the documents stays as long as a person has a role source, or the
  hidden names would show.
- The role no longer links to an article. A role written as text is visible to players once the NPC is published. A taken
  over role becomes visible once a game master changes it in the new editor or a client sends it as text. A save that leaves
  the role alone keeps it hidden.
- An old Studio shows the role in the NPC list, but as not set in its editor, and cannot clear it.
- An old pod that saves a person during a rollout drops a role text, because it replaces the whole document.
- Every start reads the documents that still need a migration. A role whose article is gone stays empty and is read again
  each time.
