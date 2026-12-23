using DmTool.Application.Migrations;
using NodaTime;

namespace DmTool.Application.Statblocks;

public sealed record StatblockResponse(
    Guid Id,
    Guid CampaignId,
    string Name,
    string Data,
    string? Notes,
    string? CopiedFromEntryId,
    string? BaseEntryId,
    Guid? BaseStatblockId,
    string? SourceKey,
    Instant CreatedAt,
    Instant? UpdatedAt,
    string StateVersion,
    MigrationHoldResponse? MigrationHold);
