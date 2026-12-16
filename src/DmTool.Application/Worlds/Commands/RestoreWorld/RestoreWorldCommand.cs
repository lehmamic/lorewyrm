using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.RestoreWorld;

public sealed record RestoreWorldCommand(WorldId WorldId) : ICommand<WorldResponse>;
