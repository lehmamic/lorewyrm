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
    public const string ReadStatblock = "readStatblock";
    public const string DescribeStatblock = "describeStatblock";
    public const string DescribeOptions = "describeOptions";
    public const string MigrateStatblock = "migrateStatblock";
    public const string StatblockChoices = "statblockChoices";
    public const string Crafting = "crafting";
    public const string Holding = "holding";
    public const string Hazard = "hazard";
    public const string AdditionTerms = "additionTerms";

    public static IReadOnlyList<string> All { get; } = [
        DeriveStats, ResolveRoll, ValidateChoices, AdvanceCost, Migrate, DescribeRolls, Difficulty, Options,
        ValidateStep, ReadStatblock, DescribeStatblock, DescribeOptions, MigrateStatblock,
        StatblockChoices, Crafting, Holding, Hazard, AdditionTerms,
    ];

    public static bool IsKnown(string operation) => All.Contains(operation, StringComparer.Ordinal);
}
