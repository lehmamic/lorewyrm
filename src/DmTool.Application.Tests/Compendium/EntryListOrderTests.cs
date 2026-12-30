using System.Text.Json;
using DmTool.Application.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Compendium;

public sealed class EntryListOrderTests
{
    private static readonly JsonElement[] Cases =
    [
        .. JsonDocument.Parse(File.ReadAllText(
                Path.Combine(Repository.Root, "src/packages/plugin-api/fixtures/entry-order-cases.json")))
            .RootElement.EnumerateArray(),
    ];

    public static TheoryData<string> Names => [.. Cases.Select(orderCase => orderCase.GetProperty("name").GetString()!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void OrdersTheSharedCasesLikeTheClient(string name)
    {
        var orderCase = Cases.Single(candidate => candidate.GetProperty("name").GetString() == name);
        var order = EntryListOrder.Parse(JsonSerializer.Serialize(new { entryViews = orderCase.GetProperty("views") }));
        string[] types = orderCase.TryGetProperty("types", out var named)
            ? [.. named.EnumerateArray().Select(type => type.GetString()!)]
            : [];
        var entries = orderCase.GetProperty("entries").EnumerateArray().Select(entry => new ListedEntry(
            entry.GetProperty("id").GetString()!,
            entry.GetProperty("type").GetString()!,
            entry.TryGetProperty("tags", out var tags) ? [.. tags.EnumerateArray().Select(tag => tag.GetString()!)] : [],
            EntrySortValues.Read(
                entry.TryGetProperty("data", out var data) ? data.GetRawText() : null,
                order.SortPathsOf(entry.GetProperty("type").GetString()!)),
            entry.GetProperty("name").GetString()!));

        var sorted = order.Sort(types, entries);

        Assert.Equal(
            orderCase.GetProperty("sections").EnumerateArray()
                .SelectMany(section => section.GetProperty("ids").EnumerateArray().Select(id => id.GetString()!)),
            sorted);
    }
}
