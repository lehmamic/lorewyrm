using DmTool.Application.RulePlugins.Queries.ListReplacedEntries;
using DmTool.Domain.Compendium;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class ListReplacedEntriesTests
{
    [Theory]
    [InlineData("1.1.0", "dizzy>dazed reeling>dazed shaky>shaken")]
    [InlineData("1.0.0", "dizzy>reeling shaky>shaken")]
    [InlineData("9.0.0", "")]
    [InlineData("latest", "")]
    public async Task ListsThePairsOfThePackOfItsEarlierVersionsAndOfTheCompendium(string version, string expected)
    {
        var context = new HandlerContext();
        context.RulePlugins.Seed(Plugin("1.0.0", pack: Condition("reeling", "dizzy")));
        context.RulePlugins.Seed(Plugin("1.1.0", pack: Condition("dazed", "reeling")));
        context.Compendium.Seed(new CompendiumEntry(
            CompendiumEntryId.From("dnd-2024:condition:shaken"),
            [Layer() with { Replaces = [CompendiumEntryId.From("dnd-2024:condition:shaky")] }]));

        var pairs = await new ListReplacedEntriesQueryHandler(context.RulePlugins, context.EntryReplacementCatalog)
            .Handle(new ListReplacedEntriesQuery("dnd-2024", version), TestContext.Current.CancellationToken);

        Assert.Equal(expected, string.Join(' ', pairs.Select(pair => $"{SlugOf(pair.From)}>{SlugOf(pair.To)}")));
    }

    private static string Condition(string slug, string former) =>
        $$$"""{"entries":[{"id":"dnd-2024:condition:{{{slug}}}","type":"condition","name":{"en":"X"},"replaces":["dnd-2024:condition:{{{former}}}"]}]}""";

    private static string SlugOf(string id) => id.Split(':')[^1];
}
