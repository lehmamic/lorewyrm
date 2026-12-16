namespace DmTool.Domain.RuleSystems;

public sealed record RuleSystem(
    RuleSystemId Id,
    string Name,
    RuleSystemStatus Status,
    IReadOnlyList<string> OfficialSettings)
{
    public bool IsActive => Status == RuleSystemStatus.Active;
}
