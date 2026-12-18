using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.RestoreWorldContributor;

public sealed record RestoreWorldContributorCommand(WorldId WorldId, UserId UserId) : ICommand<WorldResponse>;
