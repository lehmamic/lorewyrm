using DmTool.Application.Exceptions;
using DmTool.Application.Links;
using DmTool.Server.Mcp;

namespace DmTool.Server.Tests.Mcp;

public sealed class ContentSearchTests
{
    private static readonly LinkTargetResponse[] Targets =
    [
        Target("Old Höhle"),
        Target("Höhlenbär"),
        Target("Höhle"),
        Target("Mira", "The Höhle Walker"),
        Target("Guard", LinkTargetKind.Statblock),
    ];

    [Theory]
    [InlineData("höhle")]
    [InlineData(" HOHLE ")]
    public void RanksTheExactNameBeforePrefixesAndParts(string query) =>
        Assert.Equal(["Höhle", "Höhlenbär", "Mira", "Old Höhle"], Find(query));

    [Fact]
    public void FiltersByKindAndLimit()
    {
        Assert.Equal(["Guard"], Find("a", LinkTargetKind.Statblock));
        Assert.Equal(["Höhle"], Find("höhle", limit: 1));
        Assert.Empty(Find("dragon"));
    }

    [Fact]
    public void NeedsAText() => Assert.Throws<InvalidInputException>(() => Find(" "));

    [Fact]
    public void SaysHowManyMatchesTheNextPagesHold()
    {
        LinkTargetResponse[] many = [.. Enumerable.Range(0, 45).Select(index => Target($"Lamp {index:00}"))];

        var first = ContentSearch.Find(many, "lamp", null, 0, 20);
        var last = ContentSearch.Find(many, "lamp", null, 40, 20);

        Assert.Equal(("Lamp 00", "Lamp 19", 45), (first.Targets[0].Name, first.Targets[^1].Name, first.TotalCount));
        Assert.StartsWith("These are 1 to 20 of 45 matches. Pass offset 20", first.Rest, StringComparison.Ordinal);
        Assert.Equal(5, last.Targets.Count);
        Assert.Null(last.Rest);
    }

    private static IEnumerable<string> Find(string query, LinkTargetKind? kind = null, int limit = 20) =>
        ContentSearch.Find(Targets, query, kind, 0, limit).Targets.Select(target => target.Name);

    private static LinkTargetResponse Target(string name, params string[] aliases) =>
        new(LinkTargetKind.Article, Guid.NewGuid(), name, aliases);

    private static LinkTargetResponse Target(string name, LinkTargetKind kind) => new(kind, Guid.NewGuid(), name, []);
}
