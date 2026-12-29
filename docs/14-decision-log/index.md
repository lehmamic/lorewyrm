# Decision log

What belongs here is defined in [AGENTS.md](../../AGENTS.md#decision-log).

**ADRs are immutable.** The context, decision and consequences of an accepted record are never edited. When a change affects the decision itself, a
new ADR supersedes the old one, and the old one only gets the status `Superseded by ADR-NNN`. A change that leaves the decision as it is
does not belong in the log.

Numbers are never used again. Missing ones belong to removed records, and the next free number is ADR-051.

| ADR | Decision | Status |
|---|---|---|
| [ADR-002](adr-002-js-joda-for-dates-and-times.md) | Use js-joda for dates and times in TypeScript | Accepted |
| [ADR-003](adr-003-authorization-in-the-application-layer.md) | Check authorization in the application layer | Accepted |
| [ADR-004](adr-004-cover-images-in-mongodb-gridfs.md) | Store images in MongoDB GridFS | Accepted |
| [ADR-005](adr-005-generic-rule-systems-as-plugins.md) | Model rule systems as plugins of data and JavaScript | Accepted |
| [ADR-006](adr-006-compendium-and-content-packs.md) | Deliver compendium content as content packs | Accepted |
| [ADR-008](adr-008-book-licenses-per-user-and-campaign.md) | License books per user and unlock them per campaign | Accepted |
| [ADR-011](adr-011-declarative-plugin-ui.md) | Let plugins describe their UI as data | Accepted |
| [ADR-013](adr-013-characters-belong-to-users.md) | Let characters belong to users, not to campaigns | Accepted |
| [ADR-018](adr-018-mail-through-an-outbox-and-smtp.md) | Send mail over SMTP through an outbox | Accepted |
| [ADR-024](adr-024-local-agents-in-the-studio.md) | Run local agent CLIs as terminals in the Studio | Accepted |
| [ADR-025](adr-025-steering-the-app-through-its-commands.md) | Let agents steer the app only through its commands | Accepted |
| [ADR-028](adr-028-studio-releases-and-updates.md) | Distribute the Studio through GitHub releases with automatic updates | Accepted |
| [ADR-034](adr-034-agents-outside-the-studio.md) | Sign in external agents with metadata documents or one fixed client | Accepted |
| [ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md) | Move rule plugins and content packs out of the app repository | Accepted |
| [ADR-040](adr-040-compendium-entries-with-layers.md) | Store compendium entries with one layer per content pack | Accepted |
| [ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md) | Version app, plugin API, plugins and packs separately | Accepted |
| [ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md) | Make data migration part of the plugin contract | Accepted |
| [ADR-047](adr-047-plugin-themes-only-in-plugin-displays.md) | Apply plugin themes only to plugin displays | Accepted |
| [ADR-048](adr-048-one-model-for-sheet-and-creation.md) | Join character sheet and creation through compendium entries | Accepted |
| [ADR-049](adr-049-one-article-with-a-text-per-language.md) | Keep one article with a text per language | Accepted |
| [ADR-050](adr-050-character-secrets-belong-to-their-author.md) | Keep character secrets apart from the character and with their author | Accepted |
| [ADR-051](adr-051-books-completed-from-the-srd.md) | Complete a book entry with the parts of the SRD | Accepted |
