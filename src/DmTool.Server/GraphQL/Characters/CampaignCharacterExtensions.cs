using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Server.GraphQL.Campaigns;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignCharacterExtensions
{
    [GraphQLDescription("The characters the viewer may see, their own first. A player sees the finished characters of the other players too, a game master all of them.")]
    public static async Task<IReadOnlyList<CharacterModel>> GetCharactersAsync(
        [Parent] CampaignModel campaign, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListCampaignCharactersQuery(campaign.Id), cancellationToken)).Select(CharacterModel.From)];
}
