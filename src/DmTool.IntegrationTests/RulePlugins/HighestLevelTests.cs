using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class HighestLevelTests(HighestLevelFixture fixture) : IClassFixture<HighestLevelFixture>
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task EveryClassIsCalculatedAtLevel20WithinTheRounds(bool withContentPack)
    {
        var api = withContentPack ? fixture.WithSrdInTheCompendium : fixture.WithoutContentPack;
        await using var scope = api.Services.CreateAsyncScope();
        var plugins = scope.ServiceProvider.GetRequiredService<IRulePluginRepository>();
        var engine = scope.ServiceProvider.GetRequiredService<CharacterRuleEngine>();
        var plugin = (await plugins.ListBySystemAsync(RuleSystemCatalog.DnD2024, Token)).Single();
        var characters = JsonNode.Parse(await File.ReadAllTextAsync(
            Path.Combine(Repository.Root, "src", "systems", "dnd-2024", "src", "test", "level-20-characters.snap.json"), Token))!
            .AsArray();
        Assert.Equal(12, characters.Count);

        foreach (var character in characters)
        {
            var draft = JsonSerializer.SerializeToElement(character);
            var session = engine.Open((RuleSystemCatalog.DnD2024, 1), plugin, SourceAccess.OnlyOpen);
            var stats = await session.InvokeAsync(
                PluginOperation.DeriveStats,
                ("CharacterDraft", draft),
                "DerivedStats",
                0,
                "en",
                Token);
            Assert.Equal(6, stats.Result.GetProperty("values").GetProperty("proficiencyBonus").GetInt32());

            var rolls = engine.Open((RuleSystemCatalog.DnD2024, 1), plugin, SourceAccess.OnlyOpen);
            await rolls.InvokeAsync(
                PluginOperation.DescribeRolls,
                ("RollDescriptionRequest", JsonSerializer.SerializeToElement(new { character = draft })),
                "RollDescriptions",
                0,
                "en",
                Token);
        }
    }
}
