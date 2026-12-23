using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Statblocks;
using DmTool.Infrastructure.Persistence.Migrations;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Statblocks;

internal sealed record StatblockDocument(
    StatblockId Id,
    CampaignId CampaignId,
    string Name,
    string Data,
    string? Notes,
    string? BaseEntryId,
    StatblockId? BaseStatblockId,
    string? CopiedFromEntryId,
    string? SourceKey,
    Instant CreatedAt,
    Instant? UpdatedAt,
    Instant? DeletedAt,
    long? Version = null,
    string? StateVersion = null,
    MigrationHoldDocument? MigrationHold = null)
{
    public const string CollectionName = "statblocks";

    public static StatblockDocument From(Statblock statblock) =>
        new(
            statblock.Id,
            statblock.CampaignId,
            statblock.Name,
            statblock.Data,
            statblock.Notes,
            statblock.Base?.EntryId?.Value,
            statblock.Base?.StatblockId,
            statblock.CopiedFromEntryId?.Value,
            statblock.SourceKey,
            statblock.CreatedAt,
            statblock.UpdatedAt,
            statblock.DeletedAt,
            statblock.Version,
            statblock.StateVersion.Value,
            MigrationHoldDocument.From(statblock.MigrationHold));

    public Statblock ToStatblock() =>
        new(
            Id,
            CampaignId,
            Name,
            Data,
            PluginVersion.From(StateVersion ?? FormerStateVersion.Value),
            Notes,
            BaseEntryId is { } entryId ? StatblockBase.OfEntry(CompendiumEntryId.From(entryId))
            : BaseStatblockId is { } statblockId ? StatblockBase.OfStatblock(statblockId)
            : null,
            CopiedFromEntryId is { } copiedFrom ? CompendiumEntryId.From(copiedFrom) : null,
            SourceKey,
            CreatedAt,
            UpdatedAt,
            DeletedAt,
            Version,
            MigrationHold?.ToHold());
}
