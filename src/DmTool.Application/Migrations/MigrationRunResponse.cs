using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Application.Migrations;

public sealed record MigrationRunResponse(
    Guid Id,
    string RuleSystemId,
    string RuleSystemName,
    string TargetVersion,
    MigrationTrigger Trigger,
    MigrationRunStatus Status,
    string? CampaignName,
    MigrationCounts Counts,
    Instant CreatedAt,
    Instant? FinishedAt,
    Instant? BackupsUntil,
    Instant? RevertedAt,
    bool CanBeTakenBack,
    IReadOnlyList<EntryReplacementResponse> Replacements,
    string? CauseName);
