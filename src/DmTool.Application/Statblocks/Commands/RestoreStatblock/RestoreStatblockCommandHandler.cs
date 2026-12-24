using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Migrations;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.RestoreStatblock;

public sealed class RestoreStatblockCommandHandler(
    IStatblockRepository statblocks,
    StatblockMigrator migrator,
    StatblockAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreStatblockCommand, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(RestoreStatblockCommand command, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadAsync(command.StatblockId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            statblock.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        await statblocks.EnsureSourceKeyIsFreeAsync(statblock, cancellationToken);

        statblock.Restore(clock.GetCurrentInstant());
        await statblocks.UpdateAsync(statblock, cancellationToken);

        return (await migrator.LoadMigratedAsync(statblock, campaign, cancellationToken)).ToResponse();
    }
}
