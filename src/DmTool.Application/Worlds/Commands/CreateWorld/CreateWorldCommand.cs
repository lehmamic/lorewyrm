using Mediator;

namespace DmTool.Application.Worlds.Commands.CreateWorld;

public sealed record CreateWorldCommand(WorldDraft Draft) : ICommand<WorldResponse>;
