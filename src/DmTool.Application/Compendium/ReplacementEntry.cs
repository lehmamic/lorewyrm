using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed record ReplacementEntry(CompendiumEntryId Id, string Pack, IReadOnlyList<CompendiumEntryId> Replaces)
{
    public static IEnumerable<ReplacementEntry> Of(PluginPackEntrySource pack, PluginManifest manifest)
    {
        var name = $"the rule plugin {manifest.SystemId.Value}";
        return pack.Ids
            .Where(CompendiumEntryId.IsValid)
            .Select(id => new ReplacementEntry(CompendiumEntryId.From(id), name, ReplacedBy(pack.Find(id)!.Value)));
    }

    private static CompendiumEntryId[] ReplacedBy(JsonElement entry) =>
        entry.TryGetProperty("replaces", out var replaced)
            ? [.. replaced.EnumerateArray().Select(id => CompendiumEntryId.From(id.GetString()!))]
            : [];
}
