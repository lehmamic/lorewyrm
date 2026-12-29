using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Statblocks;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.CreateStatblock;

public sealed class CreateStatblockCommandHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    StatblockRules rules,
    StatblockBases bases,
    StatblockResolver resolver,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CreateStatblockCommand, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(CreateStatblockCommand command, CancellationToken cancellationToken)
    {
        var campaign = await access.AuthorizeAsync(
            command.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var ruleSet = await rules.RequireAsync(campaign, cancellationToken);
        var hasBase = command.BaseEntryId is not null || command.BaseStatblockId is not null;
        var data = command.Data is { } given ? ruleSet.Normalize(given) : hasBase ? "{}" : ruleSet.DefaultData();
        var clientVersion = command.Data is null
            ? null
            : await rules.FindClientVersionAsync(campaign, command.Client, cancellationToken);

        var copied = command.CopiedFromEntryId is { } entryId
            ? await resolver.LoadEntryAsync(campaign, ruleSet, entryId, cancellationToken)
            : null;

        var statblock = Statblock.Create(
            campaign.Id,
            command.Name,
            data,
            command.Notes,
            clientVersion ?? ruleSet.PluginVersion,
            clock.GetCurrentInstant(),
            copiedFromEntryId: copied?.Id,
            sourceKey: command.SourceKey);
        await bases.ChangeAsync(
            statblock, campaign, ruleSet, (command.BaseEntryId, command.BaseStatblockId), cancellationToken);
        await statblocks.EnsureSourceKeyIsFreeAsync(statblock, cancellationToken);
        await statblocks.AddAsync(statblock, cancellationToken);

        return statblock.ToResponse();
    }
}
