using DmTool.Domain.Invitations;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.WithdrawWorldInvitation;

public sealed record WithdrawWorldInvitationCommand(WorldId WorldId, InvitationId InvitationId) : ICommand<WorldResponse>;
