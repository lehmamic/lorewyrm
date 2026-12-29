using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.ListStatblockNpcs;

public sealed class ListStatblockNpcsQueryHandler(
    IStatblockRepository statblocks,
    IArticleRepository articles,
    StatblockAccess access,
    ArticleResponses responses,
    IAuthorizationPolicy policy)
    : IQueryHandler<ListStatblockNpcsQuery, IReadOnlyList<ArticleSummaryResponse>>
{
    public async ValueTask<IReadOnlyList<ArticleSummaryResponse>> Handle(
        ListStatblockNpcsQuery query, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadLiveAsync(query.StatblockId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            statblock.CampaignId, CampaignPermission.ViewSecrets, policy, cancellationToken);

        var users = (await articles.ListByScopeAsync(
                ArticleScope.OfCampaign(campaign.WorldId, campaign.Id), cancellationToken))
            .Where(article => article.IsNpc && article.Npc?.Statblock?.Value.StatblockId == statblock.Id);

        return await responses.SummariesAsync(users, campaign, cancellationToken);
    }
}
