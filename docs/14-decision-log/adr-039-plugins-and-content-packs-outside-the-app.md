# ADR-039: Plugins and content packs outside the app

## Context

The D&D 2024 plugin is a workspace of the app repository, and its bundle is part of the server image
([ADR-005](adr-005-generic-rule-systems-as-plugins.md)). Every rule fix is therefore an app deploy. Content packs can be
uploaded, but only by an administrator who signs in through a browser, so no CI can do it. The SRD data of the plugin is generated
from the private book pack ([ADR-019](adr-019-compendium-entries-in-rule-plugins.md)), so the open part depends on the closed one.
Authors of plugins and packs need a checkout of the app for its tools.

This was decided on 2026-12-21 and 2026-12-22 and is built step by step in the releases 0.3.0 to 0.6.0. Until a part is built,
the older ADRs describe the running system.

## Decision

We will move rule plugins and content packs into repositories of their own, which release through one upload endpoint
without a deploy of the app.

- **One repository per system.** `lorewyrm.plugins.dnd2024` is public: code under MIT, SRD under CC BY 4.0 with attribution, never
  text, names or lists from a book. A check in its CI guards that. The SRD entries are maintained there and no longer generated.
- **Books in a private repository.** `lorewyrm.packs.dnd2024` builds one pack per book (`dnd-2024-phb`, `dnd-2024-mm`,
  `dnd-2024-dmg`) without SRD text. They replace `dnd-2024-core`, which is retired
  ([ADR-042](adr-042-migration-and-cleanup-of-plugin-data.md)). The dependency turns around: packs are checked against the plugin,
  the plugin knows no pack.
- **Contract and tools on npm.** `@lorewyrm/plugin-api` and `@lorewyrm/cli` (build, test, validate, upload)
  are published under MIT and stay in the app repository. A change of the API is nearly always a change of the server too, which
  embeds the schema and runs the shims; with two repositories each would take three steps. We look at it again when
  others write plugins or a second host uses the API. All packages were renamed from `@dm-tool/*` to
  `@lorewyrm/*` for this.
- **One upload.** `POST /admin/packages` takes a zip and recognizes its kind by the content. `?dryRun=true` checks everything and
  writes nothing. `/admin/content-packs` stays as an alias that takes content packs only. Both kinds get the same answer:
  `kind`, `id`, `version`, `status`, `warnings`, `details`. The alias keeps its old answer, the import result that is otherwise in
  `details.contentPacks`, because existing clients read it. Errors are 409 (same version, other content), 413 (too large) and
  422 (invalid, with all problems).
- **What a package may contain.**

  | Content | Meaning | The server |
  |---|---|---|
  | `manifest.json`, `system.js` | plugin without data of its own | installs the plugin |
  | the same plus `pack.json` | plugin with sheet, workflows, theme and facets | installs the plugin |
  | the same plus `compendium/<pack-id>/` | plugin with compendium packs, such as `dnd-2024-srd` | installs the plugin and imports each pack as a layer ([ADR-040](adr-040-compendium-entries-with-layers.md)) |
  | the same plus `golden.json`, `migrations/` | tests of the plugin | runs the golden cases in Jint before the install |
  | `pack.json` with a `manifest`, no `system.js` | content pack | imports it as a layer |

  `system.js` makes a package a plugin. Without `manifest.json` it is invalid, and so is everything that is not in the table.
- **All or nothing.** The server checks every part first and then writes, the plugin last. A failed golden case refuses the
  package; a missing `golden.json` is a warning. Compendium packs of a plugin belong to its system and have only sources of the
  kind `srd`.
- **Same version, same content.** Other content under an existing version is refused, for plugins and for content packs. Only
  `-dev` versions may be overwritten. An interrupted import can be repeated with the same version. The local import from
  `Compendium:PackPath` at start is exempt. The check compares the content alone, without the derivation version of
  [ADR-010](adr-010-book-content-in-content-packs.md), so an unchanged pack can still be imported again to fill new derived fields.
- **Access for CI.** The Keycloak client `lorewyrm-publisher` signs in with client credentials and has the realm role
  `package-publisher`, which may upload packages and nothing else. `administrator` may still upload.
- **Automatic releases.** A merge with a new version goes to production without an approval. Every step before the upload has
  to be green: build and tests, compatibility with the server, dry run. A built book pack is never a public artifact.
- **The app without production plugins.** The image no longer contains the D&D plugin. `RulePlugins:BundlePath` stays for local
  work, tests and the fixture plugins. A CI job runs the golden cases of the plugins in production against Jint, the worker and
  the smoke test. A system with an installed release plugin is active, also without an entry in `RuleSystemCatalog`.
  Its name comes from the manifest of the highest release. A prerelease activates nothing, but content packs are accepted for it.
  The exception is a local server that prefers prereleases ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
  The catalog stays for planned systems and for the official settings of a system.

## Status

Accepted

## Consequences

- A rule fix or a new system needs no deploy of the app and no change in its repository.
- A plugin can only use what the vocabulary of the app knows. A new widget, step kind or choice type is a minor of the plugin
  API and needs a release of the app first ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- An app change can break a plugin that is not in its repository. The compatibility job is the only guard, so it must be green.
- Every change of a pack needs a new version, also a small one. Until now an import with the same version updated the pack.
- Without an approval, the checks before the upload carry the whole risk. The way back is a higher version.
- The upload does not make foreign plugins safe. They still wait for the isolation named in ADR-005; only our own publisher and
  administrators can upload.
