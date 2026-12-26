namespace DmTool.Application.RulePlugins;

public sealed record RollDescriptionResponse(
    string Id,
    string Type,
    string? Label,
    string? Dice,
    int? Modifier,
    int? Difficulty,
    string? Stat,
    string? DamageType,
    string? OnSuccess,
    string Text,
    IReadOnlyList<RollDescriptionResponse> Damage,
    RollCircumstanceResponse? Circumstance = null,
    bool? Alternative = null);
