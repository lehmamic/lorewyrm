using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Application.Cleanup.Queries.ListRulePluginVersions;

public sealed record RulePluginVersionResponse(
    string Id,
    string SystemId,
    string RuleSystemName,
    string Version,
    string Api,
    IReadOnlyList<string> Languages,
    string License,
    bool IsActive,
    Instant InstalledAt,
    int Campaigns,
    PluginVersionUse Use,
    SupersededPluginState? Superseded,
    string? KeptForStudio);
