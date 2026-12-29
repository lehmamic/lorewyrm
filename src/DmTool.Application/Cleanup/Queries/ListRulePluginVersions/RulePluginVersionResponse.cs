using NodaTime;

namespace DmTool.Application.Cleanup.Queries.ListRulePluginVersions;

public sealed record RulePluginVersionResponse(
    string Id, string RuleSystemName, string Version, Instant InstalledAt, int Campaigns, PluginVersionUse Use);
