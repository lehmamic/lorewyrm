using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Books;

internal static class BookReading
{
    public static async Task<Campaign?> LoadReadableAsync(
        this ICampaignRepository campaigns,
        CampaignId? campaignId,
        IAuthorizationPolicy policy,
        CancellationToken cancellationToken)
    {
        if (campaignId is not { } id)
        {
            return null;
        }

        var campaign = await campaigns.LoadLiveAsync(id, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        return campaign;
    }

    public static Task<SourceAccess> GetForReaderAsync(
        this ICompendiumSourceAccess sourceAccess, Campaign? campaign, CancellationToken cancellationToken) =>
        campaign is null
            ? sourceAccess.GetAsync(null, SourceScope.Reader, cancellationToken)
            : sourceAccess.GetForAsync(campaign, SourceScope.Reader, cancellationToken);

    public static RuleSystemId SystemOf(Campaign? campaign, string? systemId) =>
        campaign?.RuleSystemId
        ?? RuleSystemMapper.ParseRuleSystemId(
            systemId ?? throw new InvalidInputException("Without a campaign the rule system is required."));
}
