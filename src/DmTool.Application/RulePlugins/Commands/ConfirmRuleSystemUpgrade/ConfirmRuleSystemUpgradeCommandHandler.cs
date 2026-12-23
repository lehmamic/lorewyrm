using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.RulePlugins.Commands.ConfirmRuleSystemUpgrade;

public sealed class ConfirmRuleSystemUpgradeCommandHandler(
    ICampaignRepository campaigns,
    RulePluginSelection plugins,
    MigrationRuns migrationRuns,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<ConfirmRuleSystemUpgradeCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(
        ConfirmRuleSystemUpgradeCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var (_, pending) = await plugins.ResolveForAsync(campaign, cancellationToken);
        if (pending is null)
        {
            throw new ConflictException("No newer major version of the rule system is installed.");
        }

        campaign.ConfirmRuleSystemUpgrade(pending.Manifest.Version.MajorLine, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);
        await migrationRuns.EnsureForCampaignAsync(campaign, pending, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
