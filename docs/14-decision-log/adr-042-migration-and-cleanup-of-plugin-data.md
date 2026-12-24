# ADR-042: Migration and cleanup of plugin data

## Context

Characters, stat blocks, encounters and texts refer to data of plugins and packs. With releases of their own
([ADR-039](adr-039-plugins-and-content-packs-outside-the-app.md)) these change more often, and existing content must survive every
version. The hook `migrate` has been in the contract since API 1.0, but nothing called it, and a character did not know which
plugin version wrote its state. A renamed entry id breaks references silently. Removed entries, old plugin versions and images
stay forever, and nobody can see where they are still used.

This was decided on 2026-12-21 and 2026-12-22 and is built step by step in the releases 0.3.0 to 0.6.0. Until a part is built,
the older ADRs describe the running system.

## Decision

We will make migration part of the plugin contract, replace entry ids through data, and leave the cleanup to an administrator.

### Migration

- **`stateVersion`.** Characters and stat blocks of NPCs store the plugin version that wrote their state. Existing data takes
  it from the stored calculation, otherwise `0.9.1`.
- **Every version migrates every earlier one**, also across majors. `migrate` is mandatory when the shape of the state changes.
  Without the hook the state stays as it is and only `stateVersion` moves on. The optional hook `migrateStatblock` does the
  same for stat blocks since API 1.14.
- **Checked in the CI of the plugin.** `migrations/fixtures/<version>/` holds invented characters of every release. The test kit
  migrates them to the current version and checks `validateStep` and `deriveStats`.
- **Trial before the release.** `lorewyrm upload --dry-run` migrates all affected characters and stat blocks in memory, with the code of
  the run and the compendium as it would be after the install, and writes nothing. Ids that the upload replaces are rewritten before the
  hook runs, as after the install. Affected are those of the system that are not deleted
  and have a lower `stateVersion` than the uploaded version, in every lower major, whether confirmed or not. A version that was refused or
  taken back before is tried again. A character that needs a locked book is counted as waiting and is no failure. A failure stops the
  release: the command ends with exit code 1. The report has only ids, state versions, numbers and error messages, because the CI logs are
  public. The server replaces the name of the subject and the content of its state in a message by `…`: strings, whole numbers as a script
  prints them, and property names, because a text of a player can be a key. It keeps entry ids, the system id, booleans and `null`, and a
  property name only where the JSON Schema of the plugin API fixes it; a name that is also a free key is hidden everywhere. A plugin can also
  quote an entry it asked for, so the server hides the texts of the entries it read from content packs: every name, and the strings in tags
  and rule data except identifiers such as `pick` or `skill`. Entries of plugin packs stay readable, their author publishes them. The
  message is cut to one line of 300 characters. This is best effort, because a value that the plugin changed first is not found, so a
  plugin should throw messages without content.
- **Run after the install.** A patch or minor migrates its major line in the background, and a character that is opened earlier is
  migrated then. A new major migrates a campaign with `confirmRuleSystemUpgrade`; for a character without a campaign its owner
  confirms. Until then the former major applies to both.
- **Only a migration moves `stateVersion`**, never an ordinary write. Otherwise an older client would label a new state as old, and a
  failed character would look migrated. The exception is a stat block that is saved: the plugin has just accepted its data.
- **Failure loses nothing.** The old state stays and the character is marked. It can be played with its stored values, but
  level-up and changes of the choices wait for the next plugin version. Opening it does not try again. A result that the plugin cannot
  calculate, or that lost the play values, is a failure too. A stat block can be edited all the same, which ends the hold. A character that needs a locked book is no failure: it
  is migrated once the book is open.
- **A refused version stays refused.** A character remembers per major line the highest version that failed or was taken back. Only a
  higher version of that line is tried or offered, so a failed 2.0 does not bring back a 1.6 that was taken back, and taking back 1.2 and
  then 1.1 does not lead to 1.2 again. This memory outlives a successful migration, because that one can be taken back too. A stat block
  needs only its last hold, since its campaign never goes back to an older major.
- **A hold belongs to a major.** When a character leaves a campaign, joins one or is copied into one, a hold for another major than the
  one that applies there ends, and its choices are open again. Back in a campaign on the refused major the hold returns, without another
  attempt. A confirmation by the owner that failed or was taken back stays visible until then.
- **Backup.** Every run that changes data keeps a backup. Only an administrator takes a run back. Characters and
  stat blocks changed since then are left alone and named. Without the hook only `stateVersion` moves, so there is no backup.

### Replaced ids

- An entry may name the ids it replaces in `replaces`: in a content pack, a compendium pack of a plugin or the plugin's `pack.json`
  (API 1.17). The old id resolves to the new entry at once, unless it is still an entry (see below). A run, with the same backup, then
  rewrites the references:

  | Where | What it refers to | Changed by |
  |---|---|---|
  | Character: `state`, `draft`, `play` | entry ids and keys of choices, values and resources | `migrate`, replaced ids |
  | Character: `calculation` | plugin and pack versions, derived values, entry ids | new calculation, replaced ids |
  | Stat block: data, base, origin of a copy, notes | stat block data, entry ids, `entry:<id>` links | `migrateStatblock`, replaced ids |
  | NPC: stat block, loot, texts | entry ids, `entry:<id>` links | replaced ids |
  | Encounter: opponents, loot | entry ids | replaced ids |
  | Fight in a session: conditions and group keys of fighters | entry ids | replaced ids |
  | Articles, session logs (also secret), session notes, notes on the path, prep tasks, world description and setting notes, campaign pitch | `entry:<id>` links | replaced ids |
  | Chapters of other packs | `entry:<id>` links | not rewritten, the old id keeps resolving |

- **Derived, not stored.** What replaces what is read from the entries and layers, so retiring, restoring and new versions of a pack need
  no second state. Removed layers keep their claims, and so does a deleted plugin version (`removedRulePlugins`), or a chain over it would
  break.
- Chains lead to the last entry. A merge is several ids in one `replaces`. The import refuses circles, two entries that replace the same id
  and a change of the type or the rule system.
- **An old id that is still an entry.** In the same pack the import refuses it. If another active pack still has the entry, that
  entry stays valid under its id, and the import warns.
- **Names of opponents.** An encounter and a fight store a name for each opponent. If it is the name of a replaced entry, reading them answers
  the name of the current entry in the same language. Any other name was chosen by somebody and stays. The run does not change names.
- **The author keeps `replaces`** in every later version. Dropping it while the entry stays ends the alias for the ids that no run has
  rewritten, which are those in chapters and packs.
- **The run.** Import, plugin install, retiring and restoring start one run for the pairs that no earlier run of the system had, also a
  taken back one. It does not change `updatedAt`, the editor, `stateVersion` or a hold, and notifies nobody. A document that would become
  invalid or too long keeps its state and is listed as failed. The report names characters and stat blocks only.
- **Its own collection.** The runs live in `replacementRuns`, not in `migrationRuns`, so a server of the previous version during a deploy
  neither claims nor lists them.
- **Order of taking back.** The run of replaced ids is created before the install run of the same upload, so each has its own backup and the
  install run can be taken back alone. A later run of replaced ids changes the state of characters, so an earlier run of a plugin version
  can no longer be taken back for them until the run of replaced ids is.
- **Taking back** puts back every reference that has not changed since. The others stay and their documents are listed. The old ids keep
  resolving, and the run does not start again.

### Cleanup

- **Never automatic.** An administrator sees removed entries and layers, retired packs, majors without a campaign and orphaned
  images, with the number of references per place. What has no reference can be deleted. For the rest the administrator chooses a
  replacement or keeps it. Every deletion is logged.
- **Two exceptions.** Superseded minor and patch versions of a plugin are deleted on upload
  ([ADR-041](adr-041-separate-versions-of-app-api-plugins-and-packs.md)), and backups of runs 30 days after the run.
- **Retiring a pack** marks all its layers and chapters as removed; licenses and unlocks stay. It can be undone until the
  cleanup. A new upload does not bring the pack back, and packs that come with a plugin cannot be retired.

## Status

Accepted. Built: `stateVersion` of characters and stat blocks, and the migration fixtures in the test kit with
`lorewyrm plugin release`, which writes the snapshots of a new version. Also built: the migration in the server with holds, runs,
backups and taking back, `migrateStatblock`, the confirmation of a new major and the trial before the release. The release workflow of a
plugin comes with its repository. Also built: retiring and restoring a content pack under Administration > Content packs, and replaced
ids. Not built: the cleanup of obsolete data.

## Consequences

- A plugin that changes the shape of its state has to bring the migration, or its release fails.
- After 30 days a run can no longer be taken back.
- The plugin version that wrote a state may be deleted already, so neither a migration nor taking it back may need it.
- Every new place that stores an entry id has to be added to the rewriting run and to the count of references. Otherwise a cleanup
  can break it.
- Chapters of other packs are not rewritten, so their links depend on the old id staying resolvable.
