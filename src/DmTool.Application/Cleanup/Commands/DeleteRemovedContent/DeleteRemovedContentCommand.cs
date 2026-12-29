using Mediator;

namespace DmTool.Application.Cleanup.Commands.DeleteRemovedContent;

public sealed record DeleteRemovedContentCommand(IReadOnlyList<ContentToDelete> Items) : ICommand<CleanupResponse>;
