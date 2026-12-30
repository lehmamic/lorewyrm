namespace DmTool.Domain.RuleSystems;

public sealed record RuleSystem(
    RuleSystemId Id,
    string Name,
    RuleSystemStatus Status,
    IReadOnlyList<string> OfficialSettings,
    int MaxStartLevel = 1)
{
    public bool IsActive => Status == RuleSystemStatus.Active;

    public void EnsureActive()
    {
        if (!IsActive)
        {
            throw new DomainException($"The rule system '{Name}' is not available yet.");
        }
    }
}
