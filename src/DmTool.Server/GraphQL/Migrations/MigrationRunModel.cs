using DmTool.Application.Migrations;
using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Server.GraphQL.Migrations;

[GraphQLName("MigrationRun")]
public sealed record MigrationRunModel(
    [property: ID("MigrationRun")] MigrationRunId Id,
    string RuleSystemId,
    string RuleSystemName,
    string TargetVersion,
    MigrationTrigger Trigger,
    MigrationRunStatus Status,
    string? CampaignName,
    MigrationCountsModel Counts,
    Instant CreatedAt,
    Instant? FinishedAt,
    [property: GraphQLDescription("The backups are deleted then, and the run can no longer be taken back.")]
    Instant? BackupsUntil,
    Instant? RevertedAt,
    bool CanBeTakenBack)
{
    public static MigrationRunModel From(MigrationRunResponse run) =>
        new(
            MigrationRunId.From(run.Id),
            run.RuleSystemId,
            run.RuleSystemName,
            run.TargetVersion,
            run.Trigger,
            run.Status,
            run.CampaignName,
            MigrationCountsModel.From(run.Counts),
            run.CreatedAt,
            run.FinishedAt,
            run.BackupsUntil,
            run.RevertedAt,
            run.CanBeTakenBack);
}
