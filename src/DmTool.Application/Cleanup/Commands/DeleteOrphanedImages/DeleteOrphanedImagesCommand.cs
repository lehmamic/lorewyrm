using Mediator;

namespace DmTool.Application.Cleanup.Commands.DeleteOrphanedImages;

public sealed record DeleteOrphanedImagesCommand : ICommand<CleanupResponse>;
