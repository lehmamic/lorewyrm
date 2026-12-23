# Install a rule system

An administrator uploads a rule plugin or a content pack to the running server. The rule system can then be chosen for new campaigns.

## Sub-features

- `package-check` checks a package without writing anything.
- `package-upload` installs it. The same version with the same content changes nothing.
- `package-facets` lets existing entries be filtered by what a new plugin declares, without importing their pack again.
- `package-rights` refuses everybody who is neither administrator nor package publisher.

## How to get to it (user POV)

- `lorewyrm upload <folder> --target local|production`, or in this repository `npm run packs:upload`. It signs in and sends a zip.
- Any other program: `POST /admin/packages`, with `?dryRun=true` to check only. `/admin/content-packs` takes content packs only.
- `lorewyrm plugin dev --target local` uploads after every change.
- The folder in `Compendium:PackPath`, which the server reads at its start. This is how the sample packs get in.
- There is no page for it.

## Driving it with verify.ts

Preconditions: none. `@<folder>` builds and zips the package with the code of `lorewyrm upload` and sends it as `admin`. Run this journey last: it
adds a rule system to the wizard.

- **Only for administrators.**

```steps gm
refused "403" http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
```

- **A pack before its plugin.** Its entries are there, but nothing says what they can be filtered by.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/upload-packs/daggerheart-sample
answer "\"status\": \"imported\""
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { types { type count } facets { label } } }
answer /"facets": \[\]/
```

- **Check only.** The server says what would happen, the rule system and the filters stay as they were.

```steps admin
http POST /admin/packages?dryRun=true @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"imported\""
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { facets { label } } }
answer /"facets": \[\]/
graphql { ruleSystems { id status } }
answer /"daggerheart",\s+"status": "PLANNED"/
```

- **Install it.** A second upload changes nothing.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"imported\""
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/daggerheart
answer "\"status\": \"unchanged\""
graphql { ruleSystems { id status } }
answer /"daggerheart",\s+"status": "ACTIVE"/
```

- **Filter what was there before.** The plugin declares the tier of an adversary, the pack does not.

```steps admin
graphql { compendiumFilters(systemId: "daggerheart", type: "adversary") { facets { label values { label count } } } }
answer /"label": "Tier 1",\s+"count": 1/
graphql { compendiumEntries(systemId: "daggerheart", facets: [{ key: "tier", values: ["2"] }]) { nodes { name } } }
answer "Glass Warden"
lacks "Ash Crawler"
```

- **Proof.** A game master can choose it for a new campaign.

```steps gm
signin
goto /
click first link "New campaign"
see h1 "New campaign"
click combobox /World/
click option "Thalmere"
click button "Next"
fill textbox /^Name/ "Ember and ash"
click combobox /Rule system/
click option "Daggerheart"
click button "Next"
see h2 "Party"
shot chosen
```

## Gotchas

- `lorewyrm upload` itself is not driven: it signs in at Keycloak. The package and the endpoint are the same.
- A changed package needs a new version. The same version with other content is refused with 409, except a `-dev` version, which is replaced.
- A newer version replaces the older ones of its major version. Uploading an old one again answers `unchanged` with a warning.
