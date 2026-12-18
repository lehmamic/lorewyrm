using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.RemoveWorldContributor;

public sealed record RemoveWorldContributorCommand(WorldId WorldId, UserId UserId) : ICommand<WorldResponse>;
