using System.Text.Json;
using DmTool.Domain.Compendium;

namespace DmTool.Domain.Sessions;

internal static class VitalsRules
{
    public static void Ensure(
        int? maximumHitPoints, int damage, int? temporaryHitPoints, IReadOnlyList<FighterCondition> conditions)
    {
        if (maximumHitPoints is < 0 or > Fighter.MaxHitPoints)
        {
            throw new DomainException($"The maximum of the hit points is 0 to {Fighter.MaxHitPoints}.");
        }

        if (damage < 0 || damage > (maximumHitPoints ?? Fighter.MaxHitPoints))
        {
            throw new DomainException("The damage is 0 to the maximum of the hit points.");
        }

        if (temporaryHitPoints is < 0 or > Fighter.MaxHitPoints)
        {
            throw new DomainException($"The temporary hit points are 0 to {Fighter.MaxHitPoints}.");
        }

        if (conditions.Count > Fighter.MaxConditions
            || conditions.DistinctBy(condition => condition.EntryId).Count() != conditions.Count)
        {
            throw new DomainException($"There are at most {Fighter.MaxConditions} conditions, each of them once.");
        }

        if (conditions.Any(condition => condition.Level is < 1 or > Fighter.MaxConditionLevel))
        {
            throw new DomainException($"The level of a condition is 1 to {Fighter.MaxConditionLevel}.");
        }
    }

    public static IReadOnlyList<FighterCondition> Map(
        IReadOnlyList<FighterCondition> conditions, EntryReferenceMap map, string path)
    {
        if (conditions.Count == 0)
        {
            return conditions;
        }

        var levels = JsonSerializer.Serialize(conditions.ToDictionary(
            condition => condition.EntryId.Value, condition => condition.Level, StringComparer.Ordinal));
        var mapped = map(path, EntryReferenceForm.Json, levels);

        return mapped == levels
            ? conditions
            :
            [
                .. JsonSerializer.Deserialize<Dictionary<string, int>>(mapped)!
                    .Select(condition => new FighterCondition(CompendiumEntryId.From(condition.Key), condition.Value)),
            ];
    }
}
