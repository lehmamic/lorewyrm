using DmTool.Application.Appearances;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Authorization;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Application.Worlds;

public sealed record WorldResponse(
    Guid Id,
    string Name,
    WorldKind Kind,
    RuleSystemResponse? RuleSystem,
    string? SettingName,
    string? Description,
    string? SettingNotes,
    AppearanceResponse Appearance,
    WorldRole? ViewerRole,
    bool ViewerCanEdit,
    bool ViewerCanDelete,
    Instant CreatedAt,
    Instant? UpdatedAt);
