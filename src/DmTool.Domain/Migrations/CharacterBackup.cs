using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Migrations;

public sealed record CharacterBackup(
    string? State,
    WorkflowDraft? Draft,
    string? Play,
    CharacterCalculation? Calculation,
    PluginVersion StateVersion,
    IReadOnlyList<CharacterAddition>? Additions = null)
{
    public string Fingerprint => MigrationFingerprint.Of(State, Draft, Play, StateVersion, Additions);

    public static CharacterBackup Of(Character character) =>
        new(
            character.State,
            character.Draft,
            character.Play,
            character.Calculation,
            character.StateVersion,
            character.RecordedAdditions.Count == 0 ? null : character.RecordedAdditions);

    public CharacterBackup WithEntryReferences(EntryReferenceMap map) =>
        this with
        {
            State = State is { } state ? map("state", EntryReferenceForm.Json, state, Character.StateMaxLength) : null,
            Draft = Draft is { } draft
                ? draft with { State = map("draft", EntryReferenceForm.Json, draft.State, Character.StateMaxLength) }
                : null,
            Play = Play is { } play ? map("play", EntryReferenceForm.Json, play, Character.PlayMaxLength) : null,
            Calculation = Calculation?.WithEntryReferences(map),
            Additions = Additions is { } additions
                ? [.. additions.Select(addition => addition.WithEntryReferences(map))]
                : null,
        };
}
