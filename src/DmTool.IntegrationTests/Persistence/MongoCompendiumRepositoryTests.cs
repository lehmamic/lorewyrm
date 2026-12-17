using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Testing;
using MongoDB.Driver;
using static DmTool.Testing.CompendiumEntryFactory;

namespace DmTool.IntegrationTests.Persistence;

public sealed class MongoCompendiumRepositoryTests(MongoFixture mongo) : IClassFixture<MongoFixture>
{
    private static readonly RuleSystemId Dnd = RuleSystemId.From("dnd-2024");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StoresAndLoadsAnEntryWithAllItsParts()
    {
        var (repository, _) = await CreateAsync();
        var entry = Entry(
            sources: [new EntrySource(Book, SourceKind.Book, 12), new EntrySource(Srd, SourceKind.Srd, null)],
            variants: [new EntryVariant(Srd, SourceKind.Srd, Text("Ember Dart"), Text("Open.", "Offen."))],
            tags: ["evocation"],
            image: Image(),
            prerequisites: """{"value":"int","min":13}""");

        await repository.SaveAsync([entry], Token);
        var loaded = Assert.Single(await repository.FindByIdsAsync([entry.Id], Token));

        Assert.Equal(entry.Name.Texts, loaded.Name.Texts);
        Assert.Equal(entry.Description!.Texts, loaded.Description!.Texts);
        Assert.Equal(entry.Sources, loaded.Sources);
        Assert.Equal("Offen.", Assert.Single(loaded.Variants).Description.Texts["de"]);
        Assert.Equal(entry.Image!.ImageId, loaded.Image!.ImageId);
        Assert.Equal(entry.Image.Alt!.Texts, loaded.Image.Alt!.Texts);
        Assert.Equal(entry.Rules, loaded.Rules);
        Assert.Equal(entry.Tags, loaded.Tags);
        Assert.Equal((entry.SchemaVersion, entry.ContentHash, entry.PackId), (loaded.SchemaVersion, loaded.ContentHash, loaded.PackId));
        Assert.Equal(entry.Id, Assert.Single(await repository.ListByImageAsync(entry.Image.ImageId, Token)).Id);
    }

    [Fact]
    public async Task SearchFiltersBySystemTypeAndNameAndSkipsRemovedEntries()
    {
        var (repository, _) = await CreateAsync();
        await repository.SaveAsync(
            [
                Entry("dnd-2024:spell:ember-dart", name: Text("Ember Dart", "Glutpfeil")),
                Entry("dnd-2024:spell:frost-veil", name: Text("Frost Veil", "Frostschleier")),
                Entry("dnd-2024:monster:cave-toad", name: Text("Cave Toad", "Höhlenkröte")),
                Entry("dnd-2024:spell:old-spell", removedAt: WorldFactory.CreatedAt),
                Entry("mausritter:item:twig-spear", pack: "mausritter-sample", name: Text("Twig Spear")),
            ],
            Token);

        var spells = await repository.SearchAsync(new CompendiumSearch(Dnd, ["spell"], null, 0, 10), Token);
        var german = await repository.SearchAsync(new CompendiumSearch(Dnd, [], "HÖHLEN", 0, 10), Token);
        var paged = await repository.SearchAsync(new CompendiumSearch(Dnd, [], null, 1, 1), Token);

        Assert.Equal(["dnd-2024:spell:ember-dart", "dnd-2024:spell:frost-veil"], spells.Entries.Select(entry => entry.Id.Value));
        Assert.Equal(2, spells.TotalCount);
        Assert.Equal(["dnd-2024:monster:cave-toad"], german.Entries.Select(entry => entry.Id.Value));
        Assert.Equal(("dnd-2024:spell:ember-dart", 3), (Assert.Single(paged.Entries).Id.Value, paged.TotalCount));
    }

    [Fact]
    public async Task SavingAgainReplacesTheEntry()
    {
        var (repository, database) = await CreateAsync();
        var entry = Entry();
        await repository.SaveAsync([entry], Token);
        entry.MarkRemoved(WorldFactory.CreatedAt);

        await repository.SaveAsync([entry], Token);

        var entries = database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName);
        Assert.Equal(1, await entries.CountDocumentsAsync(_ => true, cancellationToken: Token));
        Assert.True(Assert.Single(await repository.ListByPackAsync(entry.PackId, Token)).IsRemoved);
    }

    [Fact]
    public async Task CreatesTheSearchIndexes()
    {
        var (_, database) = await CreateAsync();

        var indexes = await (await database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .Indexes.ListAsync(Token)).ToListAsync(Token);

        Assert.Superset(
            new HashSet<string> { "system_type", "pack", "image" },
            indexes.Select(index => index["name"].AsString).ToHashSet());
    }

    [Fact]
    public async Task StoresAndLoadsAContentPack()
    {
        var database = mongo.NewDatabase();
        var repository = new MongoContentPackRepository(database);
        var pack = new ContentPack(
            ContentPackId.From("dnd-2024-sample"),
            Dnd,
            "1.0.0",
            "en",
            ["en", "de"],
            [new ContentSource(Book, SourceKind.Book, Text("Sample Handbook", "Beispiel-Handbuch"), "proprietary", null)],
            "hash",
            5,
            WorldFactory.CreatedAt);

        await repository.SaveAsync(pack, Token);
        await repository.SaveAsync(pack, Token);
        var loaded = await repository.FindByIdAsync(pack.Id, Token);

        Assert.NotNull(loaded);
        Assert.Equal((pack.Version, pack.ContentHash, pack.EntryCount), (loaded.Version, loaded.ContentHash, loaded.EntryCount));
        Assert.Equal(SourceKind.Book, Assert.Single(loaded.Sources).Kind);
        Assert.Equal(1, await database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName)
            .CountDocumentsAsync(_ => true, cancellationToken: Token));
    }

    private async Task<(ICompendiumRepository Repository, IMongoDatabase Database)> CreateAsync()
    {
        var database = mongo.NewDatabase();
        await new CompendiumEntryIndexes().CreateAsync(database, Token);
        return (new MongoCompendiumRepository(database), database);
    }
}
