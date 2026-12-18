using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Characters;

public sealed class CharacterRules(IRulePluginRepository plugins)
{
    public async Task<CharacterRuleSet> ResolveAsync(
        Character character, Campaign? campaign, CancellationToken cancellationToken) =>
        campaign is not null && campaign.RuleSystemId == character.RuleSystemId
            ? await ResolveAsync(campaign, cancellationToken)
            : await ResolveAsync(character.RuleSystemId, cancellationToken);

    public async Task<CharacterRuleSet> ResolveAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var (plugin, _) = await plugins.ResolveForAsync(campaign, cancellationToken);
        return new CharacterRuleSet(campaign.RuleSystemId, campaign.RuleSystemMajor, plugin);
    }

    public async Task<CharacterRuleSet> ResolveAsync(RuleSystemId systemId, CancellationToken cancellationToken)
    {
        var (plugin, major) = await plugins.ResolveLatestForSystemAsync(systemId, cancellationToken);
        return new CharacterRuleSet(systemId, major, plugin);
    }
}
