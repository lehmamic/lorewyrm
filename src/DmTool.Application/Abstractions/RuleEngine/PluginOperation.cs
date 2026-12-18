namespace DmTool.Application.Abstractions.RuleEngine;

public static class PluginOperation
{
    public const string DeriveStats = "deriveStats";
    public const string ResolveRoll = "resolveRoll";
    public const string ValidateChoices = "validateChoices";
    public const string AdvanceCost = "advanceCost";
    public const string Migrate = "migrate";
    public const string DescribeRolls = "describeRolls";
    public const string Difficulty = "difficulty";
    public const string Options = "options";
    public const string ValidateStep = "validateStep";

    public static IReadOnlyList<string> All { get; } = [
        DeriveStats, ResolveRoll, ValidateChoices, AdvanceCost, Migrate, DescribeRolls, Difficulty, Options,
        ValidateStep,
    ];

    public static bool IsKnown(string operation) => All.Contains(operation, StringComparer.Ordinal);
}
