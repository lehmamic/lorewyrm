using System.Text.Json;
using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.IntegrationTests.Api;
using DmTool.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.IntegrationTests.RulePlugins;

public sealed class HighestLevelTests : IAsyncLifetime
{
    private readonly ApiFactory _api = new() { PackPath = string.Empty };

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public ValueTask InitializeAsync() => _api.InitializeAsync();

    public ValueTask DisposeAsync() => _api.DisposeAsync();

    [Fact]
    public async Task EveryClassIsCalculatedAtLevel20WithinTheRounds()
    {
        await using var scope = _api.Services.CreateAsyncScope();
        var plugins = scope.ServiceProvider.GetRequiredService<IRulePluginRepository>();
        var engine = scope.ServiceProvider.GetRequiredService<CharacterRuleEngine>();
        var plugin = (await plugins.ListBySystemAsync(RuleSystemCatalog.DnD2024, Token)).Single();
        var characters = JsonNode.Parse(await File.ReadAllTextAsync(
            Path.Combine(
                Repository.Root, "src", "DmTool.IntegrationTests", "RulePlugins", "level-20-characters.json"),
            Token))!
            .AsArray();
        Assert.Equal(12, characters.Count);
        // Several classes need the most memory. Built here, because the file is a copy of the plugin's snapshot
        characters.Add(OfTwoClasses(characters, "warlock", "druid"));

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

    private static JsonNode OfTwoClasses(JsonArray characters, string first, string second)
    {
        var character = OfClass(characters, first).DeepClone();
        var choices = character["choices"]!.AsObject();
        foreach (var (key, value) in OfClass(characters, second)["choices"]!.AsObject())
        {
            // A class taken later brings neither its skills nor its equipment
            if (key != $"dnd-2024:class:{second}#skills" && key != $"dnd-2024:class:{second}#equipment")
            {
                choices.TryAdd(key, value!.DeepClone());
            }
        }

        for (var level = 2; level <= 20; level++)
        {
            var taken = $"dnd-2024:class:{(level <= 10 ? first : second)}";
            choices[$"level-up@{level}#class"] = new JsonObject { ["entries"] = new JsonArray(taken) };
        }

        return character;
    }

    private static JsonNode OfClass(JsonArray characters, string name) =>
        characters.Single(character => (string?)character!["entries"]![0]!["id"] == $"dnd-2024:class:{name}")!;
}
