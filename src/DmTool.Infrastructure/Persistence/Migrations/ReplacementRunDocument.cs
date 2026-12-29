using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record ReplacementRunDocument(
    MigrationRunId Id,
    string Key,
    string SystemId,
    IReadOnlyList<EntryReplacementDocument> Replacements,
    string CauseName,
    string CauseVersion,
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
    // Apart from the other runs, because a server without this kind of run cannot read it and must not claim it
    public const string CollectionName = "replacementRuns";

    public static ReplacementRunDocument From(MigrationRun run) =>
        new(
            run.Id,
            run.Key,
            run.SystemId.Value,
            [.. run.Replacements.Select(pair => new EntryReplacementDocument(pair.From.Value, pair.To.Value))],
            run.Cause!.Name,
            run.Cause.Version,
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
            target: null,
            MigrationRun.TriggerOfReplacement(Key),
            campaignId: null,
            subject: null,
            Status,
            CreatedAt,
            FinishedAt,
            BackupsUntil,
            Counts?.ToCounts(),
            RevertedAt,
            RevertedBy,
            LeasedUntil,
            Version,
            [
                .. Replacements.Select(pair => new EntryReplacement(
                    CompendiumEntryId.From(pair.From), CompendiumEntryId.From(pair.To))),
            ],
            new ReplacementCause(CauseName, CauseVersion));
}
