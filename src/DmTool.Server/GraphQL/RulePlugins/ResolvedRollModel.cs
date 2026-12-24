using DmTool.Application.RulePlugins;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLName("ResolvedRoll")]
[GraphQLDescription("A roll as a resolved expression, such as 1d20+7 or DC 15 DEX.")]
public sealed record ResolvedRollModel(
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
    IReadOnlyList<ResolvedRollModel> Damage,
    RollCircumstanceModel? Circumstance)
{
    public static ResolvedRollModel From(RollDescriptionResponse roll) =>
        new(
            roll.Id,
            roll.Type,
            roll.Label,
            roll.Dice,
            roll.Modifier,
            roll.Difficulty,
            roll.Stat,
            roll.DamageType,
            roll.OnSuccess,
            roll.Text,
            [.. roll.Damage.Select(From)],
            roll.Circumstance is { } circumstance ? RollCircumstanceModel.From(circumstance) : null);
}
