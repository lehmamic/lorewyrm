using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Articles.Queries.ListCampaignNpcs;
using DmTool.Application.Articles.Queries.ListSceneTransitions;
using DmTool.Application.Articles.Queries.ListWorldArticles;
using DmTool.Application.Authorization;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Articles;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignArticleExtensions
{
    public static async Task<IReadOnlyList<ArticleSummaryModel>> GetArticlesAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignArticlesQuery(campaign.Id), cancellationToken)).Select(ArticleSummaryModel.From)];

    [GraphQLDescription("The NPCs of the campaign. Players get only the released ones.")]
    public static async Task<IReadOnlyList<NpcSummaryModel>> GetNpcsAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignNpcsQuery(campaign.Id), cancellationToken)).Select(NpcSummaryModel.From)];

    public static async Task<IReadOnlyList<SceneLinkModel>> GetSceneTransitionsAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListSceneTransitionsQuery(campaign.Id), cancellationToken)).Select(SceneLinkModel.From)];

    public static async Task<IReadOnlyList<ArticleSummaryModel>> GetWorldArticlesAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        if (!campaign.World.ViewerCanView)
        {
            return [];
        }

        try
        {
            return [.. (await mediator.Send(new ListWorldArticlesQuery(campaign.World.WorldId), cancellationToken)).Select(ArticleSummaryModel.From)];
        }
        catch (Exception exception) when (exception is ResourceNotFoundException or AccessDeniedException)
        {
            return [];
        }
    }
}
