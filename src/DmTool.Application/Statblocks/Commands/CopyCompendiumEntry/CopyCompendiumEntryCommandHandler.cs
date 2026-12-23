using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Statblocks;
using Mediator;
using NodaTime;

namespace DmTool.Application.Statblocks.Commands.CopyCompendiumEntry;

public sealed class CopyCompendiumEntryCommandHandler(
    IStatblockRepository statblocks,
    StatblockAccess access,
    StatblockRules rules,
    StatblockResolver resolver,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<CopyCompendiumEntryCommand, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(CopyCompendiumEntryCommand command, CancellationToken cancellationToken)
    {
        var campaign = await access.AuthorizeAsync(
            command.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var ruleSet = await rules.RequireAsync(campaign, cancellationToken);
        var entry = await resolver.LoadEntryAsync(campaign, ruleSet, command.EntryId, cancellationToken);
        var (name, data) = await resolver.ReadEntryAsync(campaign, ruleSet, entry, command.Locale, cancellationToken);

        var statblock = Statblock.Create(
            campaign.Id,
            command.Name ?? name,
            data,
            notes: null,
            ruleSet.PluginVersion,
            clock.GetCurrentInstant(),
            copiedFromEntryId: entry.Id);
        await statblocks.AddAsync(statblock, cancellationToken);

        return statblock.ToResponse();
    }
}
