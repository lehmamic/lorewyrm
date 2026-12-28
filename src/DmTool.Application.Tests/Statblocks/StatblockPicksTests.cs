using System.Text.Json;
using DmTool.Application.Statblocks;
using DmTool.Domain.Articles;
using DmTool.Testing;

namespace DmTool.Application.Tests.Statblocks;

public sealed class StatblockPicksTests
{
    private static readonly string Cases = File.ReadAllText(Path.Combine(
        Repository.Root, "src", "packages", "plugin-api", "fixtures", "statblock-choice-cases.json"));

    public static TheoryData<string> Names =>
        new(JsonDocument.Parse(Cases).RootElement.EnumerateArray().Select(one => one.GetProperty("name").GetString()!));

    [Theory]
    [MemberData(nameof(Names))]
    public async Task SettlesAsTheHostOfThePluginApiDoes(string name)
    {
        var test = JsonDocument.Parse(Cases).RootElement.EnumerateArray()
            .Single(one => one.GetProperty("name").GetString() == name);
        var expected = test.GetProperty("expected");

        var settled = await StatblockPicks.SettleAsync(
            made => Task.FromResult(Offers(test.GetProperty("choices"), made)), Picks(test.GetProperty("picks")));

        Assert.Equal(
            expected.GetProperty("offered").EnumerateArray().Select(id => id.GetString()!),
            settled.Offered.Select(choice => choice.Id));
        Assert.Equal(Picks(expected.GetProperty("choices")), settled.Choices);
    }

    private static List<NpcStatblockPick> Picks(JsonElement picks) =>
    [
        .. picks.EnumerateObject()
            .Select(pick => new NpcStatblockPick(pick.Name, Texts(pick.Value.GetProperty("options")))),
    ];

    private static string[] Texts(JsonElement texts) => [.. texts.EnumerateArray().Select(text => text.GetString()!)];

    // A choice with 'after' is only offered once that option is picked.
    private static IReadOnlyList<OfferedStatblockChoice> Offers(JsonElement choices, IReadOnlyList<NpcStatblockPick> made) =>
    [
        .. choices.EnumerateArray()
            .Where(choice => !choice.TryGetProperty("after", out var after)
                             || made.Any(pick => pick.Choice == after.GetProperty("choice").GetString()
                                                 && pick.Options.Contains(after.GetProperty("option").GetString()!)))
            .Select(choice => new OfferedStatblockChoice(
                choice.GetProperty("id").GetString()!,
                choice.GetProperty("count").GetInt32(),
                Texts(choice.GetProperty("options")))),
    ];
}
