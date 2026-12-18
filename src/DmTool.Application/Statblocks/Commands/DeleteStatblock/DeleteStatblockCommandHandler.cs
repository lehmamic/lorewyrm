using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Statblocks;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.DeleteStatblock;

public sealed class DeleteStatblockCommandHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<DeleteStatblockCommand, StatblockId>
{
    public async ValueTask<StatblockId> Handle(DeleteStatblockCommand command, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadLiveAsync(command.StatblockId, cancellationToken);
        await access.AuthorizeAsync(statblock.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);

        statblock.Delete(clock.GetCurrentInstant());
        await statblocks.UpdateAsync(statblock, cancellationToken);

        return statblock.Id;
    }
}
