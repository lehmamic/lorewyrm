# Look up the installed extensions

An administrator sees which rule plugins and content packs are installed, what each one holds and what it depends on.

## Sub-features

- `extensions-list` lists plugins and packs with type, version, status and what they need.
- `extensions-filter` shows one type, kept in the address.
- `extensions-plugin` shows a plugin with its installed versions and its packs.
- `extensions-pack` shows a pack with its facts and books.
- `extensions-links` leads from a pack to its plugin, from a plugin to its packs and from a pack to its books.
- `extensions-missing` warns about a pack whose plugin is not installed.
- `extensions-old-address` leads from the former page of the content packs.
- `extensions-german` says it in German.
- `extensions-rights` refuses everybody who is no administrator.

## How to get to it (user POV)

- Administrator: `Administration` in `Areas`, then `Extensions` under `Compendium`.
- The name of a row opens its page, `All extensions` leads back.

## Driving it with verify.ts

Preconditions: none. The steps upload the invented pack `shadowrun-curios`, whose rule system has a plugin in no journey.

- **The list,** with the warning for the missing plugin.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/content-packs/shadowrun-curios
answer /"status": "(imported|unchanged)"/
signin
click in navigation "Areas" link "Administration"
click in navigation "Administration sections" link "Extensions"
see h2 "Extensions"
text row /^D&D 5.5e \(2024\) Rule plugin/ "Active"
text row /dnd-2024-srd/ "Comes with the plugin"
text row /^dnd-2024-sample Content pack/ "D&D 5.5e (2024)"
text row /shadowrun-curios/ "Missing plugin: Shadowrun"
shot list
```

- **The filter.**

```steps admin
click radio "Plugins"
url "/admin/extensions?kind=plugins"
gone link ="dnd-2024-sample"
click radio "Content packs"
url "/admin/extensions?kind=packs"
see link ="dnd-2024-sample"
reload
see link ="dnd-2024-sample"
gone row /^D&D 5.5e \(2024\) Rule plugin/
click radio "All"
see row /^D&D 5.5e \(2024\) Rule plugin/
```

- **From a pack to its plugin, to another pack, to a book.**

```steps admin
click in table "Extensions" link ="dnd-2024-sample"
see h2 "dnd-2024-sample"
see link "Sample Handbook"
shot pack
click first link "D&D 5.5e (2024)"
see h2 "D&D 5.5e (2024)"
see h2 "Installed versions"
see in table "Packs that came with it" link "dnd-2024-srd"
see in table "Packs that depend on it" link ="dnd-2024-sample"
shot plugin
click in table "Packs that depend on it" link ="dnd-2024-sample"
see h2 "dnd-2024-sample"
click in table "Books" link "Sample Handbook"
see h2 "Sample Handbook"
goto /admin/extensions/packs/dnd-2024-sample
click in table "Books" link "Sample Reference Document"
see text "This book is open to everyone and needs no assignment."
```

- **A missing plugin, an unknown page and the old address.**

```steps admin
goto /admin/extensions/packs/shadowrun-curios
see text "Missing plugin: Shadowrun"
goto /admin/extensions/plugins/shadowrun
see text "This plugin is not installed"
click link "Back to the extensions"
see h2 "Extensions"
goto /admin/packs
url "/admin/extensions"
size 360 800
see table "Extensions"
shot list-phone
page /admin/extensions/plugins/dnd-2024
page /admin/extensions/packs/dnd-2024-sample
size 1440 900
```

- **German.**

```steps admin
goto /settings/appearance
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
goto /admin/extensions
see h2 "Erweiterungen"
see columnheader "Benötigt"
shot german
goto /settings/appearance
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

- **Only for administrators.**

```steps gm
signin
goto /admin/extensions
see text "Only administrators can open this area"
refused "Only administrators" graphql { rulePluginVersions { pluginId } }
refused "Only administrators" graphql { contentPacks { id } }
```

## Gotchas

- The name of a plugin is in several rows, as its own name and as what packs need.
- `install-rule-system` drives a plugin with two versions and why the former one is still there.
- Not driven: retiring on the page of a pack. Tests of the pages cover it, `retire-content-pack` retires from the list.
