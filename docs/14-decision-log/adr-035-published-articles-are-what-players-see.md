# ADR-035: Published articles are what players see

## Context

Articles had the status "Canon", which had no effect, and NPCs a separate release for players. Players read the whole world
wiki, drafts included, but nothing of a campaign except released NPCs. Game masters could not show a place or a plot of the
campaign, and could not prepare something in the world without showing it.

## Decision

- **One switch.** The status `Published` replaces `Canon` and the release of NPCs. It works for every category, in a world
  and in a campaign, plots and scenes included.
- **The role in the scope of the article decides.** Campaign articles: game masters of the campaign see all, players the
  published ones. World articles: owner and contributors see all, readers the published ones, inherited or not.
- **The application layer filters** (`ArticleScopeGrant`, `ArticleVisibility`), so GraphQL, link targets, short views, print
  views and MCP tools give the same answer. An article a user may not see is "not found".
- **Names of hidden articles are left out too**: as reference, parent, role and link target. A published article below a
  hidden one is shown on the top level. Players never get scene transitions, because they tell how a story can go on.
  The exception is a role taken from an article: game masters of the campaign always see it, also when they cannot open that
  article (ADR-031).
- **Publishing is an explicit action** (`setArticleStatus`, `set_article_status`). A save without a status keeps it, and a
  save that sends `PUBLISHED` for an article that is not published keeps the stored one. The import publishes nothing either.
- **`GameMasterSecret` stays.** Motivation, relationships, rumours, secret, stat block and loot of a published NPC are
  `null` for players.
- **The migration publishes nothing.** `Canon` becomes `Draft` and the old release is dropped, because many campaign articles
  were canon and must not appear. `ArticleStatusMigration` can run again without changing anything.
- **The API changes only additively.** `CANON` stays as a deprecated input and means Draft. `isReleased`,
  `setArticleRelease` and `release_article` stay, deprecated, and work on the status.

## Status

Accepted

## Consequences

- After the update players see no articles and no NPCs until something is published.
- A game master who is only a reader of the world does not see its drafts. When they save an article, references to hidden
  world articles stay as they are.
- Everything in the text of a published article is public, names in links included. Text about a hidden article stays
  readable, only without a link.
- During the rollout, and after a rollback, an older server cannot read a document with `Published`. Publish only after the
  rollout is complete.
- The agent of the Studio cannot publish through the commands of the app, they have the effect `Change`. It can with the
  MCP tool, with the rights of the user.
- Contract step, once no client uses them: remove `CANON`, `isReleased`, `setArticleRelease`, `release_article`, the
  stored `Canon` and `ArticleStatusMigration`.
