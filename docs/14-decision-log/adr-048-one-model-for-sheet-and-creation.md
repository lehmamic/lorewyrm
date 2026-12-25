# ADR-048: Join character sheet and creation through compendium entries

## Status

Accepted

## Context

Sheet, creation, level-up and "change choices" show the same things: features, choices, uses, origins and groups. Each of them gets these
from the plugin in its own way, and the link between them is missing. The app cannot tell to which feature a choice of a class belongs, or
that the prepared spells are one rule stored as one choice per level. Both the sheet and the creation are about to be rebuilt in many steps,
and each step would answer these questions differently. A comparison of the SRD with the plugin for D&D 2024 showed that most gaps are
missing links and rules the plugin does not evaluate, not missing kinds of data.

We considered moving every choice in the data to the feature it belongs to. That needs no link at all, but about three quarters of the
choices of the SRD sit on a class, so most stored choices of every character would get a new key. We also considered letting the plugin
return a finished description of every feature for each view. It is simpler to render, but it copies texts into the stored stats of a
character. Game masters read those stats, also without access to the book ([ADR-008](adr-008-book-licenses-per-user-and-campaign.md)), and
the stats do not follow the layers of an entry ([ADR-040](adr-040-compendium-entries-with-layers.md)).

## Decision

We will use the compendium entry as the only link between sheet and creation: every choice, use, origin and value names the entry it belongs
to, and the texts stay in that entry. The plugin decides what the rules say (what belongs together, is required, locked, changeable or
suggested), and the app decides how it is shown, changed and stored, with the same components in every view. The plugin API gets only what
the app has to show or ask, planned once for both rebuilds, and what only the plugin computes stays in its own data.

## Consequences

- A text of an option is written where the option is defined, so it follows the layer and the access rights of its entry. A viewer without
  the book sees the name and the choice, but no text.
- Choices stay stored under their source, so no character has to be migrated for this. When a rule spans several of them, such as the
  cantrips of a Druid and of the Magician option, the plugin names them as one list, and only the display and the change treat them as one.
- What the app needs for a group, a table or a proficiency list comes from the tags and entry views of the plugin, once per entry type.
  Content packs fit in without extra data, if they use the same tags.
- Every extension is optional, so older plugins look as before, and a system without classes and levels uses the same model.
- Traits that exist only as a sentence in the text of a species or class have to become entries of their own.
- Exchanges and effects that a player decides in play, such as turning a spell slot into another use, stay text.
