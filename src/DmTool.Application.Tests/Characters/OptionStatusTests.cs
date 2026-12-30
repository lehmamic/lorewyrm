using DmTool.Application.Characters.Workflows;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class OptionStatusTests
{
    private const string Owned = """{"owned":[{"id":"a","origin":"Oak"},{"id":"b","origin":"Oak","repeatable":true}]}""";

    private const string Limits =
        """
        {"limits":[
          {"options":["a","b","c"],"max":1,"reason":"One of these."},
          {"options":["c"],"max":0,"reason":"Not in winter."},
          {"options":["d","e"],"max":1,"reason":"One season.","sparesKept":true}]}
        """;

    [Theory]
    [InlineData("a", "", "You already have this from Oak.")]
    [InlineData("a", "a", null)]
    [InlineData("b", "", null)]
    [InlineData("z", "", null)]
    public void AnOptionThatIsOwnedIsTaken(string id, string picked, string? reason) =>
        Assert.Equal(reason, OptionStatus.Of(id, Context(Owned, picked)).Reason);

    [Theory]
    [InlineData("a", "", "", null)]
    [InlineData("b", "a", "", "One of these.")]
    [InlineData("c", "a", "", "Not in winter.")]
    [InlineData("e", "d", "", "One season.")]
    [InlineData("e", "d", "d,e", null)]
    public void ALimitLocksWithItsReason(string id, string picked, string kept, string? reason) =>
        Assert.Equal(reason, OptionStatus.Of(id, Context(Limits, picked, kept)).Reason);

    [Theory]
    [InlineData("a", true, true, null)]
    [InlineData("a", false, false, null)]
    [InlineData("b", true, true, "Two at most.")]
    public void APickedOptionKeepsWhatStandsAgainstAnotherPickApart(
        string id, bool allowsRepeats, bool isRepeatable, string? repeatReason)
    {
        var context = Context(
            """{"options":{"a":{"repeatable":true},"b":{"repeatable":true}},"limits":[{"options":["b"],"max":1,"reason":"Two at most."}]}""",
            "a,b") with
        { AllowsRepeats = allowsRepeats };

        var view = OptionStatus.Of(id, context);

        Assert.Equal((null, isRepeatable, repeatReason), (view.Reason, view.IsRepeatable, view.RepeatReason));
    }

    [Fact]
    public void WhatASingleChoiceReplacesDoesNotCount() =>
        Assert.True(OptionStatus.Of("b", Context(Limits, "a") with { Replaces = ["a"] }).IsAvailable);

    [Theory]
    [InlineData(false, "You already have this from Ash.")]
    [InlineData(true, null)]
    public void WhatEntriesGiveIsTakenUnlessItCanBeRetaken(bool canRetake, string? reason)
    {
        var context = Context("{}", "") with
        {
            FixedOwned = [new OwnedOption("a", "Ash", null, false)],
            CanRetake = _ => canRetake,
        };

        Assert.Equal(reason, OptionStatus.Of("a", context).Reason);
    }

    [Fact]
    public void ThePluginMarksAndAsks()
    {
        var view = OptionStatus.Of("a", Context(
            """{"options":{"a":{"recommended":true,"description":"Own.","confirm":{"title":"Sure?","description":"It is final."}}}}""",
            ""));

        Assert.Equal((true, "Own.", "Sure? It is final."), (view.IsRecommended, view.Description, view.Confirm));
    }

    [Fact]
    public void ALongTextIsCutAtAWord()
    {
        var text = ShortText.Excerpt(string.Join(' ', Enumerable.Repeat("**apple**,", 60)));

        Assert.EndsWith("apple…", text, StringComparison.Ordinal);
        Assert.True(text.Length <= 241);
    }

    private static OptionContext Context(string state, string picked, string kept = "") =>
        new(
            ParseJson(state),
            picked.Split(',', StringSplitOptions.RemoveEmptyEntries),
            kept.Split(',', StringSplitOptions.RemoveEmptyEntries));
}
