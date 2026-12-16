using DmTool.Application.Appearances;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Worlds;

public sealed record WorldDraft(
    WorldKind Kind,
    string? Name,
    string? RuleSystemId,
    string? SettingName,
    string? Description,
    AppearanceData Appearance);
