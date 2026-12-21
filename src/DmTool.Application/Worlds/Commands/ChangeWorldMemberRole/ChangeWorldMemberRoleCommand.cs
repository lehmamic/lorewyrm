using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.ChangeWorldMemberRole;

public sealed record ChangeWorldMemberRoleCommand(WorldId WorldId, UserId UserId, WorldRole Role) : ICommand<WorldResponse>;
