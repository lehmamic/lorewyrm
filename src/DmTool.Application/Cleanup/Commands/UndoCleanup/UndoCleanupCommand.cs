using Mediator;

namespace DmTool.Application.Cleanup.Commands.UndoCleanup;

public sealed record UndoCleanupCommand(Guid Id) : ICommand<Guid>;
