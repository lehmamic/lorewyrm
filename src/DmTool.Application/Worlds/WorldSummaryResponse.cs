using DmTool.Application.Appearances;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Worlds;

public sealed record WorldSummaryResponse(
    Guid Id,
    string Name,
    WorldKind Kind,
    AppearanceResponse Appearance,
    bool ViewerCanView);
