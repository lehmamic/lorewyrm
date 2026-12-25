using System.Text.Json.Nodes;
using DmTool.Application.Characters;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class KeptChoicesTests
{
    private const string Workflows =
        """
        "workflows": [
          { "id": "create", "kind": "create", "steps": [ { "id": "crew" } ] },
          { "id": "level-up", "kind": "advance", "steps": [ { "id": "learn" } ] },
          { "id": "change", "kind": "custom", "steps": [ { "id": "crew" } ] }
        ]
        """;

    private const string Declared = $$"""{ "entries": [], "ruleOptions": [ { "id": "rare", "default": false } ], {{Workflows}} }""";

    private const string Finished =
        """
        {"level":2,"entries":[{"id":"x:crew:pole"}],"choices":{
          "x:crew:pole#tongues":{"entries":["x:tongue:marsh"]},
          "level-up#learned":{"entries":["x:tongue:heron"]},
          "level-up@1#learned":{"entries":["x:tongue:eel"]}}}
        """;

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public void ALevelUpAfterALevelUpLeavesOutTheFormerChoiceAndKeepsItsPickAsAnEntry()
    {
        var kept = Kept(Finished, "level-up");

        Assert.Equal(
            ["level-up@1#learned", "x:crew:pole#tongues"], kept["choices"]!.AsObject().Select(c => c.Key).Order());
        Assert.Equal(["x:crew:pole", "x:tongue:heron"], Entries(kept));
    }

    [Theory]
    [InlineData("create")]
    [InlineData("change")]
    public void OtherWorkflowsKeepEveryChoice(string workflow)
    {
        var kept = Kept(Finished, workflow);

        Assert.Equal(3, kept["choices"]!.AsObject().Count);
        Assert.Equal(["x:crew:pole"], Entries(kept));
    }

    [Fact]
    public async Task TheResponseHasThemOnlyForAFinishedCharacterOfAPluginWithRuleOptions()
    {
        var (context, campaign) = Arrange(Declared);
        var character = Character.Start(
            campaign.Id, context.SignedIn, RuleSystemCatalog.DnD2024, "create", "crew", Finished, StateVersions.Current,
            WorldFactory.CreatedAt);

        Assert.Null((await context.CharacterResponses.CreateAsync(character, Token)).Draft!.Kept);

        character.SaveDraft("crew", Finished, "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        character.StartWorkflow("level-up", "learn", Finished, WorldFactory.CreatedAt);

        Assert.Contains(
            "level-up@1#learned", (await context.CharacterResponses.CreateAsync(character, Token)).Draft!.Kept!,
            StringComparison.Ordinal);

        context.Has(Plugin("1.1.0", pack: $$"""{ "entries": [], {{Workflows}} }"""));
        Assert.Null((await context.CharacterResponses.CreateAsync(character, Token)).Draft!.Kept);
    }

    private static JsonNode Kept(string finished, string workflow) =>
        JsonNode.Parse(CharacterState.KeptOf(finished, PluginWorkflow.Find(Declared, workflow)))!;

    private static IEnumerable<string> Entries(JsonNode kept) =>
        kept["entries"]!.AsArray().Select(entry => entry!.GetValue<string>());

    private static (HandlerContext Context, Campaign Campaign) Arrange(string pack)
    {
        var context = new HandlerContext();
        var world = context.Has(WorldFactory.Own(context.SignedIn));
        var campaign = context.Has(CampaignFactory.Start(world, context.SignedIn));
        context.Has(Plugin("1.0.0", pack: pack));
        return (context, campaign);
    }
}
