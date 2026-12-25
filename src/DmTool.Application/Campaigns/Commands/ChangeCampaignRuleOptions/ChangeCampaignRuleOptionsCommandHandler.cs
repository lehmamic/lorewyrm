using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignRuleOptions;

public sealed class ChangeCampaignRuleOptionsCommandHandler(
    ICampaignRepository campaigns,
    CharacterRules rules,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<ChangeCampaignRuleOptionsCommand, CampaignResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<CampaignResponse> Handle(
        ChangeCampaignRuleOptionsCommand command, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                return await ChangeAsync(command, cancellationToken);
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
            }
        }
    }

    private async Task<CampaignResponse> ChangeAsync(
        ChangeCampaignRuleOptionsCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var plugin = (await rules.ResolveAsync(campaign, cancellationToken)).RequirePlugin();
        var declared = PluginRuleOptions.DefaultsOf(plugin.Pack);
        if (command.Options.FirstOrDefault(option => !declared.ContainsKey(option.OptionId)) is { } unknown)
        {
            throw new ReferenceNotFoundException($"The rule plugin has no rule option '{unknown.OptionId}'.");
        }

        campaign.ChangeRuleOptions(
            command.Options.Select(option => KeyValuePair.Create(option.OptionId, option.IsEnabled)),
            clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
