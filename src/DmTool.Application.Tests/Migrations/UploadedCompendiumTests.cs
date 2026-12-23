using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Migrations;
using DmTool.Domain.Compendium;
using DmTool.Testing;

namespace DmTool.Application.Tests.Migrations;

public sealed class UploadedCompendiumTests
{
    private const string Id = "dnd-2024:spell:ember-dart";
    private const string Pack = "dnd-2024-sample";
    private const string OtherPack = "dnd-2024-other";

    private readonly InMemoryCompendiumRepository _stored = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task HasAnEntryThatTheUploadBrings()
    {
        var entry = await ReadAsync(Import(written: CompendiumEntryFactory.Layer(Pack)));

        Assert.Equal(Pack, Assert.Single(entry!.Layers).PackId.Value);
        Assert.Empty(_stored.All);
    }

    [Fact]
    public async Task PutsAChangedLayerOnTopOfTheStoredEntry()
    {
        _stored.Seed(CompendiumEntryFactory.Entry(Id, Pack, hash: "former"));

        var entry = await ReadAsync(Import(written: CompendiumEntryFactory.Layer(Pack, hash: "current")));

        Assert.Equal("current", Assert.Single(entry!.Layers).ContentHash);
        Assert.Equal("former", Assert.Single(_stored.All).MainLayer.ContentHash);
    }

    [Fact]
    public async Task HasARemovedLayerAsRemoved()
    {
        _stored.Seed(CompendiumEntryFactory.Entry(Id, Pack));

        var entry = await ReadAsync(
            Import(removed: CompendiumEntryFactory.Layer(Pack, removedAt: WorldFactory.CreatedAt)));

        Assert.True(entry!.IsRemoved);
        Assert.False(Assert.Single(_stored.All).IsRemoved);
    }

    [Fact]
    public async Task KeepsAnEntryThatAnotherPackStillHas()
    {
        _stored.Seed(CompendiumEntryFactory.Layered(
            Id, CompendiumEntryFactory.Layer(Pack), CompendiumEntryFactory.Layer(OtherPack)));

        var entry = await ReadAsync(
            Import(removed: CompendiumEntryFactory.Layer(Pack, removedAt: WorldFactory.CreatedAt)));

        Assert.False(entry!.IsRemoved);
    }

    [Fact]
    public async Task TheUploadedLayerTakesOverFromARetiredPack()
    {
        var retired = CompendiumEntryFactory.Layer(OtherPack) with { RetiredAt = WorldFactory.CreatedAt };
        _stored.Seed(CompendiumEntryFactory.Layered(Id, retired));

        var entry = await ReadAsync(Import(written: CompendiumEntryFactory.Layer(Pack)));

        Assert.False(entry!.IsRemoved);
        Assert.Equal(Pack, entry.MainLayer.PackId.Value);
        Assert.True(entry.LayerOf(ContentPackId.From(OtherPack))!.IsRemoved);
    }

    private async Task<CompendiumEntry?> ReadAsync(ContentPackImport import) =>
        (await new UploadedCompendium(_stored, [import]).FindByIdsAsync([CompendiumEntryId.From(Id)], Token))
        .SingleOrDefault();

    private static ContentPackImport Import(EntryLayer? written = null, EntryLayer? removed = null) =>
        new(null!, null, Layers(written), Layers(removed), [], [], null, null!);

    private static Dictionary<CompendiumEntryId, EntryLayer> Layers(EntryLayer? layer) =>
        layer is null ? [] : new() { [CompendiumEntryId.From(Id)] = layer };
}
