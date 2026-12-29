using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Tests.Characters;

public sealed class CharacterEntryReferencesTests
{
    private static readonly Instant Now = Instant.FromUtc(2026, 1, 1, 0, 0);

    [Fact]
    public void EveryPlaceOfACharacterIsMappedWithoutMarkingItAsEdited()
    {
        var character = Character();
        var updatedAt = character.UpdatedAt;
        var paths = new List<string>();

        character.MapEntryReferences((path, _, value, _) =>
        {
            paths.Add(path);
            return value.Replace("old", "new", StringComparison.Ordinal);
        });

        Assert.Equal(
            ["state", "draft", "play", "calculation.stats", "calculation.rolls.en", "calculation.usedEntries"], paths);
        Assert.Equal(("new-state", "new-draft", "new-play"), (character.State, character.Draft!.State, character.Play));
        Assert.Equal("new-stats", character.Calculation!.Stats);
        Assert.Equal("new-rolls", character.Calculation.Rolls["en"]);
        Assert.Equal("dnd-2024:item:new", character.Calculation.UsedEntries!.Keys.Single().Value);
        Assert.Equal(updatedAt, character.UpdatedAt);
    }

    [Fact]
    public void ACalculationWithoutAChangeStays()
    {
        var character = Character();
        var calculation = character.Calculation;

        character.MapEntryReferences((_, _, value, _) => value);

        Assert.Same(calculation, character.Calculation);
    }

    private static Character Character() =>
        new(
            CharacterId.New(),
            UserId.New(),
            RuleSystemCatalog.DnD2024,
            "Mira",
            CharacterStatus.Active,
            "old-state",
            new WorkflowDraft("level-up", "points", "old-draft", Now),
            PluginVersion.From("1.0.0"),
            [],
            origin: null,
            createdForCampaignId: null,
            Now,
            Now,
            deletedAt: null,
            play: "old-play",
            calculation: new CharacterCalculation(
                "1.0.0",
                Now,
                "old-stats",
                new Dictionary<string, string> { ["en"] = "old-rolls" },
                UsedEntries: new Dictionary<CompendiumEntryId, UsedEntry>
                {
                    [CompendiumEntryId.From("dnd-2024:item:old")] = new(ContentPackId.From("dnd-2024-sample")),
                }));
}
