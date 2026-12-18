using DmTool.Application.Articles.Queries.ListWorldArticles;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns.Queries.ListCampaignsOfWorld;
using DmTool.Application.Campaigns.Queries.ListGuestCampaignsOfWorld;
using DmTool.Application.Links.Queries.ListWorldLinkTargets;
using DmTool.Application.Worlds.Queries.GetWorld;
using DmTool.Application.Worlds.Queries.GetWorldMembership;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Articles;
using DmTool.Server.GraphQL.Campaigns;
using DmTool.Server.GraphQL.Links;
using Mediator;

namespace DmTool.Server.GraphQL.Worlds;

[Node]
[ObjectType<WorldModel>]
internal static partial class WorldNode
{
    [NodeResolver]
    public static async Task<WorldModel?> GetWorldAsync(
        WorldId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return WorldModel.From(await mediator.Send(new GetWorldQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    public static async Task<IReadOnlyList<CampaignModel>> GetCampaignsAsync(
        [Parent] WorldModel world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignsOfWorldQuery(world.Id), cancellationToken)).Select(CampaignModel.From)];

    [GraphQLDescription("Campaigns of other worlds with a session in this world, only those the viewer leads.")]
    public static async Task<IReadOnlyList<CampaignModel>> GetGuestCampaignsAsync(
        [Parent] WorldModel world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListGuestCampaignsOfWorldQuery(world.Id), cancellationToken)).Select(CampaignModel.From)];

    public static async Task<IReadOnlyList<ArticleSummaryModel>> GetArticlesAsync(
        [Parent] WorldModel world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListWorldArticlesQuery(world.Id), cancellationToken)).Select(ArticleSummaryModel.From)];

    [GraphQLDescription("The articles that texts of the world can link to.")]
    public static async Task<IReadOnlyList<LinkTargetModel>> GetLinkTargetsAsync(
        [Parent] WorldModel world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListWorldLinkTargetsQuery(world.Id), cancellationToken)).Select(LinkTargetModel.From)];

    public static async Task<WorldMembershipModel> GetMembershipAsync(
        [Parent] WorldModel world, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        WorldMembershipModel.From(await mediator.Send(new GetWorldMembershipQuery(world.Id), cancellationToken));
}
