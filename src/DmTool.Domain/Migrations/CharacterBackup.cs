using DmTool.Domain.Characters;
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
}
