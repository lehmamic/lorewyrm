using DmTool.Application.Invitations.Commands.AcceptInvitation;
using DmTool.Application.Invitations.Commands.DeclineInvitation;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Invitations;

[MutationType]
internal static partial class InvitationMutations
{
    [Error<ValidationError>]
    public static async Task<InvitationModel> AcceptInvitationAsync(
        string token, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        InvitationModel.From(await mediator.Send(new AcceptInvitationCommand(token), cancellationToken));

    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "token")]
    public static async Task<string> DeclineInvitationAsync(
        string token, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeclineInvitationCommand(token), cancellationToken);
}
