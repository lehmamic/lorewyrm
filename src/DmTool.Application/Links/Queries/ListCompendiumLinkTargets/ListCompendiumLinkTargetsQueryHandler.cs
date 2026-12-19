using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCompendiumLinkTargets;

public sealed class ListCompendiumLinkTargetsQueryHandler(
    ICampaignRepository campaigns,
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCompendiumLinkTargetsQuery, IReadOnlyList<CompendiumLinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<CompendiumLinkTargetResponse>> Handle(
        ListCompendiumLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        var access = await sourceAccess.GetForAsync(campaign, includeOwnBooks: false, cancellationToken);

        return
        [
            .. (await compendium.ListNamesAsync(campaign.RuleSystemId, access, cancellationToken))
                .Select(entry => entry.Select(access)?.Resolve(query.Locale, entry.OriginalLanguage) is { } name
                    ? new CompendiumLinkTargetResponse(entry.Id.Value, entry.Id.Type, name.Text)
                    : null)
                .OfType<CompendiumLinkTargetResponse>()
                .OrderBy(target => target.EntryId, StringComparer.Ordinal),
        ];
    }
}
