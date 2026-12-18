using DmTool.Application.Authorization;
using DmTool.Application.Invitations.Queries.GetInvitation;
using DmTool.Application.Invitations.Queries.ListKnownPeople;
using DmTool.Application.Invitations.Queries.ListMyInvitations;
using Mediator;

namespace DmTool.Server.GraphQL.Invitations;

[ExtendObjectType<Query>]
internal static partial class InvitationQueries
{
    public static async Task<IReadOnlyList<InvitationModel>> GetMyInvitationsAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListMyInvitationsQuery(), cancellationToken)).Select(InvitationModel.From)];

    public static async Task<InvitationModel?> GetInvitationAsync(
        string token, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return InvitationModel.From(await mediator.Send(new GetInvitationQuery(token), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    public static async Task<IReadOnlyList<KnownPersonModel>> GetKnownPeopleAsync(
        [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [.. (await mediator.Send(new ListKnownPeopleQuery(), cancellationToken)).Select(KnownPersonModel.From)];
}
