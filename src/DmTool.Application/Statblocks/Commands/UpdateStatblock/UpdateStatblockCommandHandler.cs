using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.UpdateStatblock;

public sealed class UpdateStatblockCommandHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    StatblockRules rules,
    StatblockBases bases,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<UpdateStatblockCommand, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(UpdateStatblockCommand command, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadLiveAsync(command.StatblockId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            statblock.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var ruleSet = await rules.RequireAsync(campaign, cancellationToken);

        await bases.ChangeAsync(
            statblock, campaign, ruleSet, (command.BaseEntryId, command.BaseStatblockId), cancellationToken);
        var clientVersion = await rules.FindClientVersionAsync(campaign, command.Client, cancellationToken);
        statblock.Update(
            command.Name,
            ruleSet.Normalize(command.Data),
            command.Notes,
            clientVersion ?? statblock.StateVersion,
            clock.GetCurrentInstant());
        await statblocks.UpdateAsync(statblock, cancellationToken);

        return statblock.ToResponse();
    }
}
