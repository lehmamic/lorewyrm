using System.Text.Json;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Compendium;

internal sealed record PackEntry(
    CompendiumEntryId Id, string Pack, IReadOnlyList<CompendiumEntryId> Replaces, string? RollTable = null)
{
    public static IEnumerable<PackEntry> Of(PluginPackEntrySource pack, PluginManifest manifest)
    {
        var name = $"the rule plugin {manifest.SystemId.Value}";
        return pack.Ids
            .Where(CompendiumEntryId.IsValid)
            .Select(id => (Id: id, Entry: pack.Find(id)!.Value))
            .Select(found => new PackEntry(
                CompendiumEntryId.From(found.Id),
                name,
                ReplacedBy(found.Entry),
                found.Entry.TryGetProperty("rollTable", out var table) ? table.GetRawText() : null));
    }

    private static CompendiumEntryId[] ReplacedBy(JsonElement entry) =>
        entry.TryGetProperty("replaces", out var replaced)
            ? [.. replaced.EnumerateArray().Select(id => CompendiumEntryId.From(id.GetString()!))]
            : [];
}
