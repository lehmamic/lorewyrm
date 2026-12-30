using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Compendium;

public sealed class FacetRefreshTests
{
    private const string Data = """{"level":3,"school":"illusion","ritual":true,"components":{"verbal":true}}""";

    private static readonly string LevelPack = FacetPack(Facet("spell", "level", "Level"));

    private readonly HandlerContext _context = new();

    public FacetRefreshTests() => _context.CurrentUser.IsPackagePublisher.Returns(true);

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task AnInstalledPluginUpdatesEveryLayerOfTheEntriesOfItsSystem()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Layered(
            "dnd-2024:spell:mirage",
            CompendiumEntryFactory.SrdLayer(data: """{"level":2}"""),
            CompendiumEntryFactory.Layer(data: Data),
            CompendiumEntryFactory.Layer("gone-pack", data: """{"level":1}""", removedAt: WorldFactory.CreatedAt)));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:item:lamp", data: Data));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("mausritter:spell:mirage", data: Data));

        await InstallAsync(pack: LevelPack);

        Assert.Equal(["2", "3", "1"], Entry("dnd-2024:spell:mirage").Layers.Select(layer => Assert.Single(layer.Facets).Value));
        Assert.Empty(Entry("dnd-2024:item:lamp").MainLayer.Facets);
        Assert.Empty(Entry("mausritter:spell:mirage").MainLayer.Facets);
        Assert.Equal(1, _context.Compendium.SavedCount);
    }

    [Fact]
    public async Task AFacetThatOnlyAPackDeclaresStaysWithTheEntriesOfThatPack()
    {
        await SeedPackAsync("a-pack", "school");
        await SeedPackAsync("b-pack", "ritual");
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:a", "a-pack", data: Data));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:b", "b-pack", data: Data));

        await InstallAsync(pack: LevelPack);

        Assert.Equal([new("level", "3"), new("school", "illusion")], Entry("dnd-2024:spell:a").MainLayer.Facets);
        Assert.Equal([new("level", "3"), new("ritual", "true")], Entry("dnd-2024:spell:b").MainLayer.Facets);
    }

    [Fact]
    public async Task AFacetTheNextVersionDropsDisappears()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:mirage", data: Data));
        await InstallAsync(pack: FacetPack(Facet("spell", "level", "Level"), Facet("spell", "components", "Components")));

        await InstallAsync("1.1.0", FacetPack(Facet("spell", "school", "School")));

        Assert.Equal([new("school", "illusion")], Entry("dnd-2024:spell:mirage").MainLayer.Facets);
    }

    [Theory]
    [InlineData("1.9.0")]
    [InlineData("3.0.0-beta.1")]
    public async Task AVersionThatIsNotTheHighestReleaseChangesNothing(string version)
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:mirage", data: Data));
        await InstallAsync("2.0.0", LevelPack);
        var saved = _context.Compendium.SavedCount;

        await InstallAsync(version, FacetPack(Facet("spell", "school", "School")));

        Assert.Equal(saved, _context.Compendium.SavedCount);
        Assert.Equal([new("level", "3")], Entry("dnd-2024:spell:mirage").MainLayer.Facets);
    }

    [Fact]
    public async Task InstallingAgainFinishesAnInterruptedRefreshAndThenWritesNothing()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:a", data: Data));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:b", data: Data));
        _context.Compendium.FailAfter = 1;
        await Assert.ThrowsAsync<InvalidOperationException>(() => InstallAsync(pack: LevelPack));
        _context.Compendium.FailAfter = null;

        Assert.False((await InstallAsync(pack: LevelPack)).Installed);
        await InstallAsync(pack: LevelPack);

        Assert.All(_context.Compendium.All, entry => Assert.Equal([new("level", "3")], entry.MainLayer.Facets));
        Assert.Equal(2, _context.Compendium.SavedCount);
    }

    [Fact]
    public async Task InstallingAReplacedVersionAgainFinishesTheInterruptedRefreshOfTheNewerOne()
    {
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:a", data: Data));
        _context.Compendium.Seed(CompendiumEntryFactory.Entry("dnd-2024:spell:b", data: Data));
        await InstallAsync(pack: LevelPack);
        _context.Compendium.FailAfter = 1;
        await Assert.ThrowsAsync<InvalidOperationException>(
            () => InstallAsync("1.1.0", FacetPack(Facet("spell", "school", "School"))));
        _context.Compendium.FailAfter = null;
        _context.PublishedStudios.Has("0.10.0", "1.0");
        await _context.FinishMigrationsAsync();

        var response = await InstallAsync(pack: LevelPack);

        Assert.False(response.Installed);
        Assert.Null(response.Plugin);
        Assert.All(_context.Compendium.All, entry => Assert.Equal([new("school", "illusion")], entry.MainLayer.Facets));
    }

    private CompendiumEntry Entry(string id) => _context.Compendium.All.Single(entry => entry.Id.Value == id);

    private async Task<InstallRulePluginResponse> InstallAsync(string version = "1.0.0", string pack = Pack) =>
        await new InstallRulePluginCommandHandler(_context.Policy, _context.RulePluginInstaller)
            .Handle(Install(version, pack: pack), Token);

    private Task SeedPackAsync(string id, string key) =>
        _context.ContentPacks.SaveAsync(
            new ContentPack(
                ContentPackId.From(id),
                RuleSystemCatalog.DnD2024,
                "1.0.0",
                "en",
                ["en"],
                [new ContentSource(CompendiumEntryFactory.Book, SourceKind.Book, CompendiumEntryFactory.Text("Book"), "proprietary", null)],
                "hash",
                1,
                WorldFactory.CreatedAt,
                [new FacetDefinition("spell", key, CompendiumEntryFactory.Text(key), [])]),
            Token);
}
