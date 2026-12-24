namespace DmTool.Domain.Sessions;

public sealed record FighterValues(int? InitiativeBonus, int? MaximumHitPoints, string? InitiativeDice = null)
{
    public static readonly FighterValues Unknown = new(null, null);
}
