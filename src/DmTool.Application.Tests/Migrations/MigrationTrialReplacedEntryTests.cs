using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Migrations;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Statblocks;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Migrations;

public sealed class MigrationTrialReplacedEntryTests
{
    private const string Lamp = "dnd-2024:item:lamp";
    private const string Lantern = "dnd-2024:item:lantern";
    private const string Beacon = "dnd-2024:item:beacon";
    private const string ContentPack = "dnd-2024-sample";

    private readonly MigrationScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheHooksSeeTheIdsOfTheUploadedCompendium()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(Lamp, CompendiumEntryFactory.SrdLayer()));
        var (character, statblock) = SeedReferencesTo(Lamp);
        _scenario.Engine.FailsFor = Lamp;

        var trial = await TryAsync(imports: [RenamedLamp(CompendiumEntryFactory.SrdLayer())]);

        Assert.Empty(trial.Failures);
        Assert.Equal((new CharacterTrialCounts(1, 0, 0), new StatblockTrialCounts(1, 0)), (trial.Characters, trial.Statblocks));
        Assert.Equal((0, 0), (_scenario.Context.Characters.UpdateCount, _scenario.Context.Statblocks.UpdateCount));
        Assert.Equal((MigrationScenario.Former, MigrationScenario.Former), (character.StateVersion, statblock.StateVersion));
    }

    [Fact]
    public async Task TheHooksSeeTheIdsOfTheUploadedPluginPack()
    {
        SeedReferencesTo(Lamp);
        _scenario.Engine.FailsFor = Lamp;

        var trial = await TryAsync(pack: PackWith(Lantern, replaces: Lamp));

        Assert.Empty(trial.Failures);
    }

    [Fact]
    public async Task AChainOverAStoredAndAnUploadedReplacementLeadsToTheLastEntry()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(
            Lantern, Replacing(CompendiumEntryFactory.SrdLayer(), Lamp)));
        SeedReferencesTo(Lamp);
        _scenario.Engine.FailsFor = Lantern;

        var trial = await TryAsync(pack: MigrationScenario.Pack, imports:
        [
            Import(
                written: (Beacon, Replacing(CompendiumEntryFactory.SrdLayer(), Lantern)),
                removed: (Lantern, Replacing(CompendiumEntryFactory.SrdLayer(removedAt: WorldFactory.CreatedAt), Lamp))),
        ]);

        Assert.Empty(trial.Failures);
    }

    [Fact]
    public async Task AHookFindsAnUploadedEntryByItsFormerId()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(Lamp, CompendiumEntryFactory.SrdLayer()));
        _scenario.Statblock();
        _scenario.Engine.AsksFor = Lamp;

        await TryAsync(imports: [RenamedLamp(CompendiumEntryFactory.SrdLayer())]);

        Assert.Equal(Lantern, _scenario.Engine.Found?.GetProperty("id").GetString());
    }

    [Fact]
    public async Task ACharacterWaitsForTheBookOfTheEntryThatReplacesItsOwn()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(Lamp, CompendiumEntryFactory.SrdLayer()));
        SeedReferencesTo(Lamp);

        var trial = await TryAsync(imports: [RenamedLamp(CompendiumEntryFactory.Layer(ContentPack))]);

        Assert.Equal(new CharacterTrialCounts(0, 0, 1), trial.Characters);
    }

    [Fact]
    public async Task AFailureHidesTextsWhoseLinksWereRewritten()
    {
        const string AboutTheLamp = "Ask [the smith](entry:dnd-2024:item:lamp) at night";
        var aboutTheLantern = AboutTheLamp.Replace(Lamp, Lantern, StringComparison.Ordinal);
        const string Smith = "dnd-2024:item:smith";
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(
            Smith,
            CompendiumEntryFactory.SrdLayer(data: $$"""{"hint":"{{AboutTheLamp}}"}""", origin: PackOrigin.ContentPack)));
        _scenario.Finished();
        _scenario.Statblock(data: $$"""{"notes":"{{AboutTheLamp}}"}""");
        _scenario.Engine.AsksFor = Smith;
        _scenario.Engine.FailsAlways = true;
        _scenario.Engine.Reason = $"Bad: {aboutTheLantern}";

        var trial = await TryAsync(imports: [RenamedLamp(CompendiumEntryFactory.SrdLayer())]);

        Assert.Equal(
            ["Plugin dnd-2024 (migrate): Bad: …", "Plugin dnd-2024 (migrateStatblock): Bad: …"],
            trial.Failures.Select(failure => failure.Message));
    }

    [Fact]
    public async Task TheReplacementsOfTheUploadStayOutOfTheScope()
    {
        _scenario.Context.Compendium.Seed(CompendiumEntryFactory.Layered(Lamp, CompendiumEntryFactory.SrdLayer()));
        SeedReferencesTo(Lamp);
        var context = _scenario.Context;
        var ruleEngine = context.CharacterRuleEngine(_scenario.Engine);
        var trial = new MigrationTrial(
            context.Campaigns, context.Characters, context.Statblocks, context.RulePlugins, ruleEngine,
            context.CharacterMigrator(_scenario.Engine), context.StatblockMigrator(_scenario.Engine),
            NullLogger<MigrationTrial>.Instance);
        var plugin = Plugin("1.2.0", pack: PackWith(Beacon, replaces: "dnd-2024:item:torch"));

        await trial.RunAsync(plugin, [RenamedLamp(CompendiumEntryFactory.SrdLayer())], Token);

        var known = await ruleEngine.StoredEntries.LoadReplacementsAsync(RuleSystemCatalog.DnD2024, plugin: null, Token);
        Assert.True(known.IsEmpty);
        Assert.Equal(Lamp, Assert.Single(context.Compendium.All).Id.Value);
        Assert.Equal(0, context.Compendium.SavedCount);
    }

    private (Character Character, Statblock Statblock) SeedReferencesTo(string id) =>
        (
            _scenario.Finished(state: $$"""
                {"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[{"id":"{{id}}"}]}
                """),
            _scenario.Statblock(data: $$"""{"weapon":"{{id}}"}"""));

    private static ContentPackImport RenamedLamp(EntryLayer layer) =>
        Import(
            written: (Lantern, Replacing(layer, Lamp)),
            removed: (Lamp, CompendiumEntryFactory.SrdLayer(removedAt: WorldFactory.CreatedAt)));

    private static EntryLayer Replacing(EntryLayer layer, string id) =>
        layer with { Replaces = [CompendiumEntryId.From(id)] };

    private static ContentPackImport Import((string Id, EntryLayer Layer) written, (string Id, EntryLayer Layer) removed) =>
        new(null!, null, Layers(written), Layers(removed), [], [], null, null!);

    private static Dictionary<CompendiumEntryId, EntryLayer> Layers((string Id, EntryLayer Layer) entry) =>
        new() { [CompendiumEntryId.From(entry.Id)] = entry.Layer };

    private static string PackWith(string id, string replaces) =>
        MigrationScenario.Pack.Replace(
            "\"entries\": []",
            $$"""
            "entries": [{ "id": "{{id}}", "type": "item", "name": { "en": "Lantern" }, "replaces": ["{{replaces}}"] }]
            """,
            StringComparison.Ordinal);

    private Task<MigrationTrialResponse> TryAsync(
        string pack = MigrationScenario.Pack, IReadOnlyList<ContentPackImport>? imports = null) =>
        _scenario.Context.MigrationTrial(_scenario.Engine).RunAsync(Plugin("1.2.0", pack: pack), imports ?? [], Token);
}
