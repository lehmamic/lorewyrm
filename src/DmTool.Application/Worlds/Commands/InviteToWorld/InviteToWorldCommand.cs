using DmTool.Application.Invitations;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.InviteToWorld;

public sealed record InviteToWorldCommand(WorldId WorldId, InviteeData Invitee, string? Locale) : ICommand<WorldResponse>;
