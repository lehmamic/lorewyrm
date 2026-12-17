namespace DmTool.Application.RulePlugins;

public sealed record RuleSystemUpgradeResponse(string? FromVersion, string ToVersion, int ToMajor);
