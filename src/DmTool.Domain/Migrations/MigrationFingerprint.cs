using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Migrations;

internal static class MigrationFingerprint
{
    public static string Of(
        string? state,
        WorkflowDraft? draft,
        string? play,
        PluginVersion stateVersion,
        IReadOnlyList<CharacterAddition>? additions = null)
    {
        var content = JsonSerializer.Serialize<string?[]>(
            [
                state, draft?.WorkflowId, draft?.StepId, draft?.State, play, stateVersion.Value,
                .. (additions ?? []).Select(ContentOf),
                .. draft?.CreationLevels.States ?? [],
            ]);
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(content)));
    }

    private static string ContentOf(CharacterAddition addition) =>
        JsonSerializer.Serialize<object?[]>(
            [addition.EntryId.Value, addition.Role, addition.Note, addition.IsFromGameMaster]);
}
