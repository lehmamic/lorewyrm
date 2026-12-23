using DmTool.Application.Statblocks;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using DmTool.Server.GraphQL.Migrations;
using NodaTime;

namespace DmTool.Server.GraphQL.Statblocks;

[GraphQLName("Statblock")]
public sealed record StatblockModel(
    StatblockId Id,
    [property: ID("Campaign")] CampaignId CampaignId,
    string Name,
    [property: GraphQLDescription("The own values as JSON by field id. With a base only the values that differ from it.")]
    string Data,
    string? Notes,
    string? CopiedFromEntryId,
    string? BaseEntryId,
    [property: ID("Statblock")] StatblockId? BaseStatblockId,
    string? SourceKey,
    Instant CreatedAt,
    Instant? UpdatedAt,
    [property: GraphQLDescription("The version of the rule plugin the values belong to. Send it back when saving an edit.")]
    string StateVersion,
    MigrationHoldModel? MigrationHold)
{
    public static StatblockModel From(StatblockResponse statblock) =>
        new(
            StatblockId.From(statblock.Id),
            CampaignId.From(statblock.CampaignId),
            statblock.Name,
            statblock.Data,
            statblock.Notes,
            statblock.CopiedFromEntryId,
            statblock.BaseEntryId,
            statblock.BaseStatblockId is { } id ? StatblockId.From(id) : null,
            statblock.SourceKey,
            statblock.CreatedAt,
            statblock.UpdatedAt,
            statblock.StateVersion,
            MigrationHoldModel.From(statblock.MigrationHold));
}
