using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Migrations;

public sealed record CharacterBackup(
    string? State, WorkflowDraft? Draft, string? Play, CharacterCalculation? Calculation, PluginVersion StateVersion)
{
    public string Fingerprint => MigrationFingerprint.Of(State, Draft, Play, StateVersion);

    public static CharacterBackup Of(Character character) =>
        new(character.State, character.Draft, character.Play, character.Calculation, character.StateVersion);
}
