using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Cleanup;
using DmTool.Domain.Cleanups;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.RulePlugins;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Cleanup;

internal sealed record CleanedUpItemDocument(
    Guid Id,
    CleanupId CleanupId,
    Guid AdministratorId,
    Instant StartedAt,
    Instant ExpiresAt,
    [property: BsonIgnoreIfNull] string? TargetId = null,
    [property: BsonIgnoreIfNull] List<EntryLayerDocument>? EntryLayers = null,
    [property: BsonIgnoreIfNull] BookSectionLayerDocument? Section = null,
    [property: BsonIgnoreIfNull] ContentPackDocument? Pack = null,
    [property: BsonIgnoreIfNull] bool? IsPackDeleted = null,
    [property: BsonIgnoreIfNull] RulePluginDocument? Plugin = null,
    [property: BsonIgnoreIfNull] List<ImageId>? Images = null)
{
    public const string CollectionName = "cleanedUpItems";

    public static CleanedUpItemDocument From(StartedCleanup cleanup, CleanedUpItem item)
    {
        var document = new CleanedUpItemDocument(
            Guid.CreateVersion7(),
            cleanup.Id,
            cleanup.AdministratorId,
            cleanup.StartedAt,
            cleanup.StartedAt + JournaledCleanup.Retention);

        return item switch
        {
            CleanedUpEntry entry => document with
            {
                TargetId = entry.Id.Value,
                EntryLayers = [.. entry.Layers.Select(EntryLayerDocument.From)],
            },
            CleanedUpSection { Section: var (section, retiredAt) } => document with
            {
                TargetId = section.Id.Value,
                Section = BookSectionLayerDocument.From(section) with { RetiredAt = retiredAt },
            },
            CleanedUpPack pack => document with
            {
                Pack = ContentPackDocument.From(pack.Former),
                IsPackDeleted = pack.IsDeleted,
            },
            CleanedUpPlugin plugin => document with { Plugin = RulePluginDocument.From(plugin.Plugin) },
            CleanedUpImages images => document with { Images = [.. images.Ids] },
            _ => throw new InvalidOperationException($"{item.GetType().Name} cannot be stored."),
        };
    }

    public CleanedUpItem ToItem() =>
        this switch
        {
            { EntryLayers: { } layers } => new CleanedUpEntry(
                CompendiumEntryId.From(TargetId!), [.. layers.Select(layer => layer.ToLayer())]),
            { Section: { } section } => new CleanedUpSection(
                new RetiredBookSection(section.ToSection(TargetId!), section.RetiredAt!.Value)),
            { Pack: { } pack } => new CleanedUpPack(pack.ToPack(), IsPackDeleted ?? false),
            { Plugin: { } plugin } => new CleanedUpPlugin(plugin.ToRulePlugin()),
            { Images: { } images } => new CleanedUpImages(images),
            _ => throw new InvalidOperationException($"The item {Id} of the cleanup {CleanupId} is empty."),
        };
}
