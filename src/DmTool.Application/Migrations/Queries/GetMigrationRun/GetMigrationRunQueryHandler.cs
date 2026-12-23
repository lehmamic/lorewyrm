using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Migrations.Queries.GetMigrationRun;

public sealed class GetMigrationRunQueryHandler(
    IMigrationRunRepository runs, MigrationRunResponses responses, IAuthorizationPolicy policy)
    : IQueryHandler<GetMigrationRunQuery, MigrationRunDetailResponse>
{
    public async ValueTask<MigrationRunDetailResponse> Handle(
        GetMigrationRunQuery query, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();
        var run = await runs.FindByIdAsync(query.RunId, cancellationToken)
            ?? throw new ResourceNotFoundException("migration run");

        return new MigrationRunDetailResponse(
            (await responses.CreateAsync([run], cancellationToken))[0],
            [
                .. (await runs.ListItemsAsync(run.Id, cancellationToken))
                    .Where(item => item.Outcome is not (MigrationOutcome.Migrated or MigrationOutcome.Reverted))
                    .OrderBy(item => item.Outcome)
                    .ThenBy(item => item.Name, StringComparer.OrdinalIgnoreCase)
                    .Select(item => new MigrationItemResponse(
                        item.Subject.Kind, item.Subject.Id, item.Outcome, item.Name, item.Message)),
            ]);
    }
}
