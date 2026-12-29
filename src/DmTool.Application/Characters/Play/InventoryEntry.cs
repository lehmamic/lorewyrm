using System.Text.Json.Nodes;

namespace DmTool.Application.Characters.Play;

// A stored item with what the rules say about it, twin of ShownItem of the app
internal sealed record InventoryEntry(string Id, JsonObject Item, JsonObject? Known, bool? IsEquipped)
{
    public int Index { get; init; }

    public string? Entry => (string?)Item["entry"];

    public string? Name => (string?)Item["name"];

    public string? Note => (string?)Item["note"];

    public int Quantity => Item["quantity"]!.GetValue<int>();

    public string? Slot => (string?)Known?["slot"];

    public IReadOnlyList<string> OfferedStates => [.. (Known?["states"] as JsonObject ?? []).Select(state => state.Key)];

    // Twin of groupKeyOf of the app
    public string GroupKey =>
        new JsonArray(Entry is null ? "name" : "entry", Entry ?? Name, Note ?? string.Empty).ToJsonString();

    public static IReadOnlyList<InventoryEntry> Read(JsonObject inventory, JsonObject? derived, JsonArray? order)
    {
        var byEntry = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
        foreach (var (id, item) in inventory)
        {
            if ((string?)item!["entry"] is { } entry && derived?[id] is JsonObject known)
            {
                byEntry[entry] = known;
            }
        }

        var ranks = (order ?? []).Select((id, rank) => (Id: (string)id!, rank))
            .DistinctBy(ranked => ranked.Id)
            .ToDictionary(ranked => ranked.Id, ranked => ranked.rank, StringComparer.Ordinal);

        return
        [
            .. inventory.Select((stored, index) =>
                {
                    var item = stored.Value!.AsObject();
                    var own = derived?[stored.Key] as JsonObject;
                    var known = own
                                ?? ((string?)item["entry"] is { } entry ? byEntry.GetValueOrDefault(entry) : null);
                    var equipped = (bool?)(item["equipped"] ?? own?["equipped"]);
                    return new InventoryEntry(
                        stored.Key, item, known, known?["equipped"] is null ? null : equipped == true) { Index = index };
                })
                .OrderBy(entry => ranks.GetValueOrDefault(entry.Id, ranks.Count)),
        ];
    }
}
