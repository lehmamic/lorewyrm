using DmTool.Domain.Appearances;

namespace DmTool.Application.Appearances;

public sealed record AppearanceData(AppearanceColor Color, Guid? CoverImageId);
