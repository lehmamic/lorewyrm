namespace DmTool.Application.Abstractions.RuleEngine;

public static class PluginOperation
{
    public const string DeriveStats = "deriveStats";
    public const string ResolveRoll = "resolveRoll";
    public const string ValidateChoices = "validateChoices";
    public const string AdvanceCost = "advanceCost";
    public const string Migrate = "migrate";

    public static IReadOnlyList<string> All { get; } = [DeriveStats, ResolveRoll, ValidateChoices, AdvanceCost, Migrate];

    public static bool IsKnown(string operation) => All.Contains(operation, StringComparer.Ordinal);
}
