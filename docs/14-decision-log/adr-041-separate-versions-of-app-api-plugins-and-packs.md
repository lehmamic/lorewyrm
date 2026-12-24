# ADR-041: Separate versions of app, API, plugins and packs

## Context

Plugins and packs get repositories and releases of their own
([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)). Today their versions hang together: the plugin is deployed with
the app, and the package of the plugin API has a version that says nothing about the API. The Studio is the hard case. It runs
plugins with the shims of its own build and is not deployed with the server, so the first plugin for a newer API minor would break
every Studio that is not updated.

This was decided on 2026-12-21 and 2026-12-22 and is built step by step in the releases 0.3.0 to 0.6.0. Until a part is built,
the older ADRs describe the running system.

## Decision

We will version app, plugin API, plugins and content packs separately, and let the server choose the plugin version the client
can run.

| What | Version | Meaning |
|---|---|---|
| Web app and server | none, a build id | deployed with every push to `main` |
| Studio | semver, `src/studio/package.json` | [ADR-028](adr-028-studio-releases-and-updates.md) |
| `@lorewyrm/plugin-api` | major.minor is the API version | a patch fixes types or the test kit |
| Plugin | semver of its own | a major breaks stored characters and needs a confirmation per campaign |
| Content pack | semver of its own | may name the plugin versions it needs in `requires` |

- **Publishing the npm packages.** After every successful deploy a workflow publishes `@lorewyrm/plugin-api` and `@lorewyrm/cli`
  when their version is not on npm yet, and sets the tag (`plugin-api@x.y.z`, `cli@x.y.z`). Because the deploy comes first, a
  stable API version is never ahead of production. A `-next` version is published by hand.
- **Choice by the client API.** Web app and Studio send the API versions of their shims in the header `X-Plugin-Api`. The server
  returns the highest plugin version in the pinned major that this client can run. Without the header it answers as today. For its
  own calculations the server always takes the highest version in that major.
- **No forced update of the Studio.** When no installed version fits, the client shows a hint to update (web app: to reload)
  instead of sheet and workflows. Stored values stay readable.
- **`GET /api/plugin-host`** names the API versions, the build id and the installed plugins, without sign-in, so the CI of a
  plugin can check its release. Content packs are listed only for `administrator` and `package-publisher`.
- **`requires` only warns.** The import accepts a pack that does not fit and says so. The CI of the packs checks strictly against
  the plugin in production.
- **Replaced plugin versions.** After a successful install the server deletes the older versions of the same major line, when the
  new one needs no newer API. Otherwise the highest version per older API minor stays for clients that are not updated.
  Other majors stay, and a prerelease deletes no release. Number, checksum and replaced entry ids of a deleted version are kept, so it cannot
  come back, neither with the same nor with other content. Only a `-dev` version may be uploaded again with other content.
  Every deletion is logged.
- **The calculation knows its versions.** The stored calculation of a character
  ([ADR-022](adr-022-play-values-and-stored-calculation.md)) names the plugin version and also the content packs it used, with
  their versions, and which pack each used entry came from. When one of the versions differs from the installed one, or the order of the books has changed, the character is
  calculated again when the sheet is opened. With locked options the old calculation stays, as in ADR-022.
  The order counts only for the entries the character uses, and only while the version it was calculated with is still open. For the
  owner of the character this is decided with the books of the campaign and their own books, for everyone else only with the books
  of the campaign. Otherwise a game master who opens the sheet would replace the values of a player with those of a private book.
- **Prereleases** are chosen only with `RulePlugins:PreferPrereleases`, which counts only in the environment Development.
  `-dev` versions may be overwritten (ADR-039), so that `lorewyrm plugin dev` can upload with every change.
  The compendium packs of a prerelease follow the same setting: without it they are checked but not imported. They are also not
  imported when a higher version of the system is installed, because that version provides the entries (ADR-040). The answer to the
  upload warns about both. A calculation is also outdated when a `-dev` plugin or a used `-dev` pack was overwritten after it.

## Status

Accepted. Built: the choice by the client API, the update hint, `GET /api/plugin-host`, the versions in the calculation, the
deletion of replaced plugin versions, the prereleases and the new calculation after a changed order of the books.

## Consequences

- A Studio that sends `X-Plugin-Api` keeps working with an older plugin version. Versions up to 0.2.0 do not send it and get the
  highest version in the major, so they have to be updated before the first plugin with a newer API minor is installed.
- The server may calculate with a newer plugin version than an old Studio, so values can differ until the Studio is updated.
- The database does not fill up with old plugin versions. There is no way back to a deleted one, only a new and higher version.
- A client that asks for a deleted version gets the current one of the same major line that it can run, or the highest one. The
  server chooses it, so Studios that are already installed need no update for this.
- A correction in a content pack reaches characters. Until now only a new plugin version did.
- A calculation without pack versions, or without the packs of its entries, counts as outdated and is made again once.
- API majors and all their minors stay supported as long as an installed plugin needs them.
