using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.RestoreStatblock;

public sealed class RestoreStatblockCommandHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RestoreStatblockCommand, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(RestoreStatblockCommand command, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadAsync(command.StatblockId, cancellationToken);
        await access.AuthorizeAsync(statblock.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        await statblocks.EnsureSourceKeyIsFreeAsync(statblock, cancellationToken);

        statblock.Restore(clock.GetCurrentInstant());
        await statblocks.UpdateAsync(statblock, cancellationToken);

        return statblock.ToResponse();
    }
}
