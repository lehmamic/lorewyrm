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
    bool CanBeTakenBack,
    [property: GraphQLDescription("The replaced ids of a run that rewrites references, empty for other runs.")]
    IReadOnlyList<EntryReplacementModel> Replacements,
    [property: GraphQLDescription(
        "The content pack or rule system whose entries replaced the ids, null for other runs. Its version is the target version. "
        + "For a chosen replacement the name of the replaced entry, and the target version is the name of the new one.")]
    string? CauseName)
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
            run.CanBeTakenBack,
            [.. run.Replacements.Select(pair => new EntryReplacementModel(pair.From, pair.To))],
            run.CauseName);
}
