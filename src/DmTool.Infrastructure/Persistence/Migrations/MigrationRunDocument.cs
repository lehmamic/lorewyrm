using DmTool.Domain.Campaigns;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record MigrationRunDocument(
    MigrationRunId Id,
    string Key,
    string SystemId,
    string Target,
    MigrationTrigger Trigger,
    CampaignId? CampaignId,
    MigrationSubjectDocument? Subject,
    MigrationRunStatus Status,
    Instant CreatedAt,
    Instant? FinishedAt,
    Instant? BackupsUntil,
    MigrationCountsDocument? Counts,
    Instant? RevertedAt,
    UserId? RevertedBy,
    Instant? LeasedUntil,
    long? Version)
{
    public const string CollectionName = "migrationRuns";

    public static MigrationRunDocument From(MigrationRun run) =>
        new(
            run.Id,
            run.Key,
            run.SystemId.Value,
            run.RequireTarget().Value,
            run.Trigger,
            run.CampaignId,
            run.Subject is { } subject ? MigrationSubjectDocument.From(subject) : null,
            run.Status,
            run.CreatedAt,
            run.FinishedAt,
            run.BackupsUntil,
            run.Counts is { } counts ? MigrationCountsDocument.From(counts) : null,
            run.RevertedAt,
            run.RevertedBy,
            run.LeasedUntil,
            run.Version);

    public MigrationRun ToRun() =>
        new(
            Id,
            Key,
            Domain.RuleSystems.RuleSystemId.From(SystemId),
            PluginVersion.From(Target),
            Trigger,
            CampaignId,
            Subject?.ToSubject(),
            Status,
            CreatedAt,
            FinishedAt,
            BackupsUntil,
            Counts?.ToCounts(),
            RevertedAt,
            RevertedBy,
            LeasedUntil,
            Version);
}
