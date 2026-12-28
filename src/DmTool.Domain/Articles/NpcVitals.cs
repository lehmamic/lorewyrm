using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;

namespace DmTool.Domain.Articles;

public sealed record NpcVitals
{
    public NpcVitals(
        int? maximumHitPoints, int damage, int temporaryHitPoints, IReadOnlyList<FighterCondition> conditions)
    {
        VitalsRules.Ensure(maximumHitPoints, damage, temporaryHitPoints, conditions);

        MaximumHitPoints = maximumHitPoints;
        Damage = damage;
        TemporaryHitPoints = temporaryHitPoints;
        Conditions = conditions;
    }

    public static NpcVitals None { get; } = new(null, 0, 0, []);

    // Null while the stat block says it.
    public int? MaximumHitPoints { get; }

    public int Damage { get; }

    public int TemporaryHitPoints { get; }

    public IReadOnlyList<FighterCondition> Conditions { get; }

    public NpcVitals WithoutMaximum() =>
        MaximumHitPoints is null ? this : new(null, Damage, TemporaryHitPoints, Conditions);

    // What a fight that was saved with values changes. A value it only echoes back stays as it was; null without a change.
    public NpcVitals? After(Fighter shown, FighterState saved)
    {
        if (saved.Damage is not { } damage)
        {
            return null;
        }

        var temporary = saved.TemporaryHitPoints ?? shown.TemporaryHitPoints;
        var conditions = saved.Conditions ?? shown.Conditions;
        var maximumChanged = saved.MaximumHitPoints != shown.ShownMaximumHitPoints;
        var damageChanged = maximumChanged || damage != shown.Damage;
        var temporaryChanged = temporary != shown.TemporaryHitPoints;
        var conditionsChanged = !conditions.ToHashSet().SetEquals(shown.Conditions);

        return damageChanged || temporaryChanged || conditionsChanged
            ? new NpcVitals(
                maximumChanged ? saved.MaximumHitPoints : MaximumHitPoints,
                damageChanged ? damage : Damage,
                temporaryChanged ? temporary : TemporaryHitPoints,
                conditionsChanged ? conditions : Conditions)
            : null;
    }

    internal NpcVitals WithEntryReferences(EntryReferenceMap map)
    {
        var conditions = VitalsRules.Map(Conditions, map, "vitals.conditions");

        return ReferenceEquals(conditions, Conditions)
            ? this
            : new(MaximumHitPoints, Damage, TemporaryHitPoints, conditions);
    }

    public bool Equals(NpcVitals? other) =>
        other is not null
        && MaximumHitPoints == other.MaximumHitPoints
        && Damage == other.Damage
        && TemporaryHitPoints == other.TemporaryHitPoints
        && Conditions.SequenceEqual(other.Conditions);

    public override int GetHashCode() => HashCode.Combine(MaximumHitPoints, Damage, TemporaryHitPoints, Conditions.Count);
}
