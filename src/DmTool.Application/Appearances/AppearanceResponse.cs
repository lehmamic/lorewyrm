using DmTool.Domain.Appearances;

namespace DmTool.Application.Appearances;

public sealed record AppearanceResponse(AppearanceColor Color, Guid? CoverImageId);
