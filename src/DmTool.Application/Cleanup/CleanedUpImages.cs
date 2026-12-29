using DmTool.Domain.Images;

namespace DmTool.Application.Cleanup;

public sealed record CleanedUpImages(IReadOnlyList<ImageId> Ids) : CleanedUpItem;
