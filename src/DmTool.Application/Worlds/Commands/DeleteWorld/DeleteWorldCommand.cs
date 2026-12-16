using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.DeleteWorld;

public sealed record DeleteWorldCommand(WorldId WorldId) : ICommand<WorldId>;
