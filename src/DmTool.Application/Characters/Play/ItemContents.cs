using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Characters.Play;

internal sealed record ItemContents(PluginEntryFilter Items, PluginEntryFilter Holds)
{
    public const string Holding = "holds";

    public static IReadOnlyList<ItemContents> Of(string pack, EntryReplacements renamed)
    {
        using var document = JsonDocument.Parse(pack);
        return document.RootElement.TryGetProperty("itemContents", out var contents)
            ?
            [
                .. contents.EnumerateArray().Select(content => new ItemContents(
                    PluginEntryFilter.Parse(renamed.InJson(content.GetProperty("items"))),
                    PluginEntryFilter.Parse(renamed.InJson(content.GetProperty(Holding))))),
            ]
            : [];
    }

    // What an item already held before is not checked again, so a changed pack does not lock the inventory
    public static IReadOnlyList<(string Item, string Held)> NewIn(JsonObject? before, JsonObject? after) =>
    [
        .. PairsOf(after).Except(PairsOf(before)),
    ];

    private static IEnumerable<(string Item, string Held)> PairsOf(JsonObject? inventory) =>
        (inventory ?? [])
        .Select(item => ((string?)item.Value?["entry"], (string?)item.Value?[Holding]))
        .Where(pair => pair.Item1 is not null && pair.Item2 is not null)
        .Select(pair => (pair.Item1!, pair.Item2!));
}
