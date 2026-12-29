using DmTool.Application.Encounters.Queries.ListNewEncounterParty;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Server.GraphQL.Encounters;

[ExtendObjectType<Query>]
internal static partial class EncounterQueries
{
    public static Task<EncounterModel?> GetEncounterAsync(
        [ID("Encounter")] EncounterId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        EncounterNode.GetEncounterAsync(id, mediator, cancellationToken);

    [GraphQLDescription("Every finished character of the campaign, and who of them takes part in a new encounter.")]
    public static async Task<IReadOnlyList<EncounterCharacterModel>> GetNewEncounterPartyAsync(
        [ID("Campaign")] CampaignId campaignId, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new ListNewEncounterPartyQuery(campaignId), cancellationToken))
                .Select(EncounterCharacterModel.From),
        ];
}
