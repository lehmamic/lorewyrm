using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Cleanup;

public sealed class RulePluginUsage(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    IContentPackRepository packs,
    PluginUpdatePolicy updates)
{
    internal async Task<UsedRulePlugins> LoadAsync(CancellationToken cancellationToken)
    {
        var onMajors = await campaigns.ListRuleSystemsWithDeletedAsync(cancellationToken);
        var live = onMajors.Where(campaign => !campaign.IsDeleted)
            .Select(campaign => (campaign.Id, campaign.SystemId))
            .ToHashSet();
        var withoutCampaign = (await characters.ListRuleSystemsWithDeletedAsync(cancellationToken))
            .Where(character => character.CampaignId is not { } id || !live.Contains((id, character.SystemId)))
            .Select(character => (character.SystemId, character.Major))
            .ToHashSet();
        HashSet<RuleSystemId> withContent =
            [.. (await packs.ListAsync(cancellationToken)).Where(pack => !pack.IsRetired).Select(pack => pack.SystemId)];

        return new UsedRulePlugins(
            onMajors.CountBy(campaign => (campaign.SystemId, campaign.Major)).ToDictionary(), withoutCampaign, withContent, updates);
    }
}
