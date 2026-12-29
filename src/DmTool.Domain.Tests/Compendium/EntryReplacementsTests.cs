using DmTool.Domain.Compendium;
using DmTool.Testing;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Domain.Tests.Compendium;

public sealed class EntryReplacementsTests
{
    private const string A = "dnd-2024:feat:a";
    private const string B = "dnd-2024:feat:b";
    private const string C = "dnd-2024:feat:c";

    [Fact]
    public void AChainLeadsToTheLastEntry()
    {
        var replacements = Replacements([Claim(B, A), Claim(C, B)], C);

        Assert.Equal((Id(C), Id(C), Id(C)), (replacements.Resolve(Id(A)), replacements.Resolve(Id(B)), replacements.Resolve(Id(C))));
        Assert.Equal([Pair(A, C), Pair(B, C)], replacements.Effective);
    }

    [Fact]
    public void AChainLeadsOverARemovedEntry()
    {
        var replacements = Replacements([Claim(B, A, isActive: false), Claim(C, B)], C);

        Assert.Equal(Id(C), replacements.Resolve(Id(A)));
    }

    [Fact]
    public void AClaimOfAnActiveEntryComesBeforeOneOfARemovedEntry()
    {
        var replacements = Replacements([Claim(B, A, isActive: false), Claim(C, A)], C);

        Assert.Equal(Id(C), replacements.Resolve(Id(A)));
    }

    [Fact]
    public void AChoiceComesBeforeTheClaimOfAnActiveEntry()
    {
        var replacements = Replacements([Claim(B, A), Claim(C, A, isActive: false) with { IsChosen = true }], B, C);

        Assert.Equal(Id(C), replacements.Resolve(Id(A)));
        Assert.Equal([Pair(A, C)], replacements.Chosen);
    }

    [Fact]
    public void AChoiceForAnEntryThatIsActiveAgainRests()
    {
        var replacements = Replacements([Claim(C, A, isActive: false) with { IsChosen = true }], A, C);

        Assert.Equal(Id(A), replacements.Resolve(Id(A)));
    }

    [Fact]
    public void GivenPairsApplyEvenToAnActiveEntry()
    {
        var replacements = EntryReplacements.OfPairs([Pair(A, C)]);

        Assert.Equal((Id(C), Id(B)), (replacements.Resolve(Id(A)), replacements.Resolve(Id(B))));
        Assert.Equal([Pair(A, C)], replacements.Effective);
    }

    [Fact]
    public void AnActiveEntryKeepsItsId()
    {
        var replacements = Replacements([Claim(B, A), Claim(C, B)], A, B, C);

        Assert.Equal((Id(A), Id(B)), (replacements.Resolve(Id(A)), replacements.Resolve(Id(B))));
        Assert.Empty(replacements.Effective);
    }

    [Fact]
    public void RenamingBackLeadsToTheEntryThatIsActive()
    {
        var replacements = Replacements([Claim(B, A, isActive: false), Claim(A, B)], A);

        Assert.Equal((Id(A), Id(A)), (replacements.Resolve(Id(A)), replacements.Resolve(Id(B))));
        Assert.Equal([Pair(B, A)], replacements.Effective);
    }

    [Fact]
    public void ACircleOfRemovedEntriesLeadsNowhere()
    {
        var replacements = Replacements([Claim(B, A, isActive: false), Claim(A, B, isActive: false)]);

        Assert.Equal((Id(A), Id(B)), (replacements.Resolve(Id(A)), replacements.Resolve(Id(B))));
        Assert.Empty(replacements.Effective);
    }

    [Fact]
    public void AnIdThatEndsAtARemovedEntryResolvesButIsNotEffective()
    {
        var replacements = Replacements([Claim(B, A, isActive: false)]);

        Assert.Equal(Id(B), replacements.Resolve(Id(A)));
        Assert.Empty(replacements.Effective);
    }

    [Fact]
    public void OnlyKeepsTheGivenPairsThatAreEffective()
    {
        var replacements = Replacements([Claim(B, A), Claim("dnd-2024:feat:d", C)], B, "dnd-2024:feat:d");

        var only = replacements.Only([Pair(A, B), Pair(C, B)]);

        Assert.Equal([Pair(A, B)], only.Effective);
        Assert.Equal((Id(B), Id(C)), (only.Resolve(Id(A)), only.Resolve(Id(C))));
    }

    [Theory]
    [InlineData(A, B)]
    [InlineData("dnd-2024:feat:a#skill", "dnd-2024:feat:b#skill")]
    [InlineData("dnd-2024:feat:a-storm", "dnd-2024:feat:a-storm")]
    [InlineData("the dnd-2024:feat:a id", "the dnd-2024:feat:a id")]
    public void RenamesAnIdAndAChoiceKey(string value, string expected) =>
        Assert.Equal(expected, Replacements([Claim(B, A)], B).InId(value));

    [Theory]
    [InlineData("[x](entry:dnd-2024:feat:a) and [y](entry:dnd-2024:feat:a \"t\")", "[x](entry:dnd-2024:feat:b) and [y](entry:dnd-2024:feat:b \"t\")")]
    [InlineData("[x [y]](<entry:dnd-2024:feat:a>)", "[x [y]](<entry:dnd-2024:feat:b>)")]
    [InlineData("<entry:dnd-2024:feat:a>\n\n[ref]: entry:dnd-2024:feat:a", "<entry:dnd-2024:feat:b>\n\n[ref]: entry:dnd-2024:feat:b")]
    [InlineData("[x](entry:dnd-2024:feat:a-storm) entry:dnd-2024:feat:a", "[x](entry:dnd-2024:feat:a-storm) entry:dnd-2024:feat:a")]
    public void RewritesOnlyLinkTargetsOfTheWholeIdInMarkdown(string text, string expected) =>
        Assert.Equal(expected, Replacements([Claim(B, A)], B).InMarkdown(text));

    [Fact]
    public void AnEntryClaimsWithEveryLayerAndOnlyLiveLayersCount()
    {
        var entry = Layered(
            C,
            Layer("one") with { Replaces = [Id(A)] },
            Layer("two", removedAt: WorldFactory.CreatedAt) with { Replaces = [Id(B)] });

        Assert.Equal([Claim(C, A), Claim(C, B, isActive: false)], entry.ReplacementClaims);
    }

    private static CompendiumEntryId Id(string id) => CompendiumEntryId.From(id);

    [Fact]
    public void EveryFormerIdOfAnEntryIsListedChainsIncluded()
    {
        const string A = "dnd-2024:spell:a";
        const string B = "dnd-2024:spell:b";
        const string C = "dnd-2024:spell:c";
        var replacements = Replacements([Claim(C, B), Claim(B, A, isActive: false)], C);

        Assert.Equal([A, B], replacements.ReplacedBy(Id(C)));
        Assert.Empty(replacements.ReplacedBy(Id(A)));
    }

    private static ReplacementClaim Claim(string by, string replaces, bool isActive = true) => new(Id(by), Id(replaces), isActive);

    private static EntryReplacement Pair(string from, string to) => new(Id(from), Id(to));

    private static EntryReplacements Replacements(ReplacementClaim[] claims, params string[] active) =>
        EntryReplacements.Of(claims, active.Select(Id).ToHashSet());
}
