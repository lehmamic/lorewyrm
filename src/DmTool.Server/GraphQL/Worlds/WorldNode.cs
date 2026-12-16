using DmTool.Application.Authorization;
using DmTool.Application.Campaigns.Queries.ListCampaignsOfWorld;
using DmTool.Application.Worlds.Queries.GetWorld;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Campaigns;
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
}
