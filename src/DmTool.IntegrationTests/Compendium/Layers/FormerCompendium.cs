using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Infrastructure.Images;
using DmTool.Testing;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Compendium.Layers;

internal static class FormerCompendium
{
    public const string FirstBook = "dnd-2024:book-one";
    public const string SecondBook = "dnd-2024:book-two";

    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private static readonly BsonDocument Documents = BsonDocument.Parse(File.ReadAllText(PathOf("former-documents.json")));

    public static string[] EntryIds => [.. Entries.Select(entry => entry["_id"].AsString)];

    public static Guid[] ImageIds =>
        [.. Entries.Select(entry => entry["imageId"]).OfType<BsonBinaryData>().Select(id => id.ToGuid(GuidRepresentation.Standard)).Distinct()];

    private static IEnumerable<BsonDocument> Entries => Documents["compendiumEntries"].AsBsonArray.Select(entry => entry.AsBsonDocument);

    public static string PathOf(string file) =>
        Path.Combine(Repository.Root, "src", "DmTool.IntegrationTests", "Compendium", "Layers", file);

    public static async Task InsertAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        foreach (var collection in Documents)
        {
            await database.GetCollection<BsonDocument>(collection.Name).InsertManyAsync(
                collection.Value.AsBsonArray.Select(document => document.DeepClone().AsBsonDocument),
                cancellationToken: cancellationToken);
        }

        var images = new GridFsImageStore(database);
        foreach (var id in ImageIds)
        {
            await images.SaveAsync(
                new StoredImage(ImageId.From(id), "image/png", Png, null, WorldFactory.CreatedAt), cancellationToken);
        }
    }
}
