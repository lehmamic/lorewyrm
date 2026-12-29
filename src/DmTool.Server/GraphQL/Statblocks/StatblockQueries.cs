using DmTool.Application.Statblocks.Queries.GetStatblockTemplate;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

[ExtendObjectType<Query>]
internal static partial class StatblockQueries
{
    public static Task<StatblockModel?> GetStatblockAsync(
        [ID("Statblock")] StatblockId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        StatblockNode.GetStatblockAsync(id, mediator, cancellationToken);

    [GraphQLDescription("The values a new stat block starts with: those of a compendium entry, of another stat block, or the defaults of the rule system.")]
    public static async Task<StatblockTemplateModel> GetStatblockTemplateAsync(
        [ID("Campaign")] CampaignId campaignId,
        string? entryId,
        [ID("Statblock")] StatblockId? statblockId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        StatblockTemplateModel.From(await mediator.Send(
            new GetStatblockTemplateQuery(campaignId, entryId, statblockId, locale), cancellationToken));
}
