namespace DmTool.Domain.Sessions;

public sealed record FighterValues(int? InitiativeBonus, int? MaximumHitPoints)
{
    public static readonly FighterValues Unknown = new(null, null);
}
