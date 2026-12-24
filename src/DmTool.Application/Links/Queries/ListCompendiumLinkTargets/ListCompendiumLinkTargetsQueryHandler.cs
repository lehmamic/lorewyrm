using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Compendium;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCompendiumLinkTargets;

public sealed class ListCompendiumLinkTargetsQueryHandler(
    ICampaignRepository campaigns,
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    EntryReplacementCatalog replacements,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListCompendiumLinkTargetsQuery, IReadOnlyList<CompendiumLinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<CompendiumLinkTargetResponse>> Handle(
        ListCompendiumLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);
        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);

        var renamed = await replacements.LoadAsync(campaign.RuleSystemId, plugin: null, cancellationToken);

        return
        [
            .. (await compendium.ListNamesAsync(campaign.RuleSystemId, access, cancellationToken))
                .Select(entry => new CompendiumLinkTargetResponse(
                    entry.Id.Value,
                    entry.Id.Type,
                    entry.Name.Resolve(query.Locale, entry.OriginalLanguage).Text,
                    renamed.ReplacedBy(entry.Id)))
                .OrderBy(target => target.EntryId, StringComparer.Ordinal),
        ];
    }
}
