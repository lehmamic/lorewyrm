using DmTool.Application.Migrations.Commands.RevertMigrationRun;
using DmTool.Domain.Migrations;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Migrations;

[MutationType]
internal static partial class MigrationRunMutations
{
    [Error<ValidationError>]
    [GraphQLDescription("Restores the backups of a run in the background. Only for administrators.")]
    public static async Task<MigrationRunModel> RevertMigrationRunAsync(
        [ID("MigrationRun")] MigrationRunId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        MigrationRunModel.From(await mediator.Send(new RevertMigrationRunCommand(id), cancellationToken));
}
