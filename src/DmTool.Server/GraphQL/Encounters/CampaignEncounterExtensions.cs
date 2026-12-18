using DmTool.Application.Encounters.Queries.ListCampaignEncounters;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignEncounterExtensions
{
    [GraphQLDescription("The encounters of the campaign. Empty for players.")]
    public static async Task<IReadOnlyList<EncounterModel>> GetEncountersAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new ListCampaignEncountersQuery(campaign.Id), cancellationToken))
                .Select(EncounterModel.From),
        ];
}
