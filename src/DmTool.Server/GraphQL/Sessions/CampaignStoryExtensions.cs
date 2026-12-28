using DmTool.Application.Sessions.Queries.ListCampaignStory;
using DmTool.Application.Sessions.Queries.ListStoryCharacters;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Server.GraphQL.Campaigns;
using HotChocolate.Types.Pagination;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<CampaignModel>]
internal static partial class CampaignStoryExtensions
{
    [UsePaging(
        AllowBackwardPagination = false,
        DefaultPageSize = ListCampaignStoryQuery.DefaultLimit,
        MaxPageSize = ListCampaignStoryQuery.MaxLimit)]
    [GraphQLDescription("The played sessions with the log entries the viewer may read, newest first.")]
    public static async Task<Connection<StorySessionModel>> GetStoryAsync(
        [Parent] CampaignModel campaign,
        SessionLogKind? kind,
        [GraphQLDescription("Only the diaries of this character.")][ID("Character")] CharacterId? characterId,
        int? first,
        string? after,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        bool oldestFirst = false,
        [GraphQLDescription("Only what the whole group reads.")] bool asPlayers = false)
    {
        var page = await mediator.Send(
            new ListCampaignStoryQuery(
                campaign.Id,
                oldestFirst,
                kind,
                characterId,
                asPlayers,
                OffsetCursor.StartAfter(after),
                first ?? ListCampaignStoryQuery.DefaultLimit),
            cancellationToken);

        return OffsetCursor.ToConnection(
            page.Sessions.Select(session => (StorySessionModel.From(session), session.Position)),
            page.HasNextPage,
            hasPreviousPage: after is not null);
    }

    [GraphQLDescription("The characters with a diary of a played session that the viewer may read, by name.")]
    public static async Task<IReadOnlyList<SessionLogCharacterModel>> GetStoryCharactersAsync(
        [Parent] CampaignModel campaign,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        [GraphQLDescription("Only what the whole group reads.")] bool asPlayers = false) =>
        [
            .. (await mediator.Send(new ListStoryCharactersQuery(campaign.Id, asPlayers), cancellationToken))
                .Select(SessionLogCharacterModel.From),
        ];
}
