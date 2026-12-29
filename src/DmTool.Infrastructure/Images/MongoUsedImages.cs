using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Images;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Cleanup;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Images;

internal sealed class MongoUsedImages(IMongoDatabase database) : IUsedImages
{
    public async Task<IReadOnlySet<ImageId>> ListAsync(CancellationToken cancellationToken)
    {
        var used = new HashSet<ImageId>();

        var worlds = await database.GetCollection<WorldDocument>(WorldDocument.CollectionName)
            .Find(world => world.Appearance.CoverImageId != null)
            .Project(world => world.Appearance.CoverImageId)
            .ToListAsync(cancellationToken);
        used.UnionWith(worlds.OfType<ImageId>());

        var campaigns = await database.GetCollection<CampaignDocument>(CampaignDocument.CollectionName)
            .Find(campaign => campaign.Appearance.CoverImageId != null)
            .Project(campaign => campaign.Appearance.CoverImageId)
            .ToListAsync(cancellationToken);
        used.UnionWith(campaigns.OfType<ImageId>());

        var characters = await database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName)
            .Find(character => character.AvatarImageId != null || character.CoverImageId != null)
            .Project(character => new { character.AvatarImageId, character.CoverImageId })
            .ToListAsync(cancellationToken);
        used.UnionWith(characters.SelectMany(character => new[] { character.AvatarImageId, character.CoverImageId }).OfType<ImageId>());

        var packs = await database.GetCollection<ContentPackDocument>(ContentPackDocument.CollectionName)
            .Find(_ => true)
            .Project(pack => pack.Sources.Select(source => source.Cover))
            .ToListAsync(cancellationToken);
        used.UnionWith(ToIds(packs.SelectMany(covers => covers)));

        var entries = await database.GetCollection<CompendiumEntryDocument>(CompendiumEntryDocument.CollectionName)
            .Find(_ => true)
            .Project(entry => new
            {
                entry.ImageId,
                Layers = entry.Layers!.Select(layer => layer.Image == null ? null : (Guid?)layer.Image.ImageId),
            })
            .ToListAsync(cancellationToken);
        used.UnionWith(ToIds(entries.SelectMany(entry => (entry.Layers ?? []).Append(entry.ImageId))));

        var sections = await database.GetCollection<BookSectionDocument>(BookSectionDocument.CollectionName)
            .Find(_ => true)
            .Project(section => new
            {
                Images = section.Images.Select(image => image.ImageId),
                Layers = section.Layers!.Select(layer => layer.Images.Select(image => image.ImageId)),
            })
            .ToListAsync(cancellationToken);
        used.UnionWith(sections
            .SelectMany(section => (section.Layers ?? []).SelectMany(images => images).Concat(section.Images))
            .Select(ImageId.From));

        // An undo within the next minutes brings these back
        var cleanedUp = await database.GetCollection<CleanedUpItemDocument>(CleanedUpItemDocument.CollectionName)
            .Find(item => item.EntryLayers != null || item.Section != null || item.Pack != null)
            .ToListAsync(cancellationToken);
        used.UnionWith(ToIds(cleanedUp.SelectMany(item =>
            (item.EntryLayers ?? []).Select(layer => layer.Image?.ImageId)
                .Concat((item.Section?.Images ?? []).Select(image => (Guid?)image.ImageId))
                .Concat((item.Pack?.Sources ?? []).Select(source => source.Cover)))));

        return used;
    }

    private static IEnumerable<ImageId> ToIds(IEnumerable<Guid?> ids) => ids.OfType<Guid>().Select(ImageId.From);
}
