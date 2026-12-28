using DmTool.Domain.Articles;
using DmTool.Infrastructure.Persistence.Sessions;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record NpcVitalsDocument(
    int? MaximumHitPoints, int Damage, int TemporaryHitPoints, IReadOnlyList<FighterConditionDocument> Conditions)
{
    public static NpcVitalsDocument From(NpcVitals vitals) =>
        new(
            vitals.MaximumHitPoints,
            vitals.Damage,
            vitals.TemporaryHitPoints,
            [.. vitals.Conditions.Select(FighterConditionDocument.From)]);

    public NpcVitals ToVitals() =>
        new(MaximumHitPoints, Damage, TemporaryHitPoints, [.. Conditions.Select(condition => condition.ToCondition())]);
}
