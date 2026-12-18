using DmTool.Domain.Invitations;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.RestoreWorldInvitation;

public sealed record RestoreWorldInvitationCommand(WorldId WorldId, InvitationId InvitationId) : ICommand<WorldResponse>;
