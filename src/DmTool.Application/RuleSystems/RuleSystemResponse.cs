using DmTool.Domain.RuleSystems;

namespace DmTool.Application.RuleSystems;

public sealed record RuleSystemResponse(
    string Id, string Name, RuleSystemStatus Status, IReadOnlyList<string> OfficialSettings, int MaxStartLevel);
