using DmTool.Domain.RulePlugins;

namespace DmTool.Domain.Migrations;

public sealed class RefusedMigrations
{
    private readonly Dictionary<int, MigrationHold> _byMajorLine;

    private RefusedMigrations(IEnumerable<MigrationHold> holds) =>
        _byMajorLine = holds.ToDictionary(hold => hold.Target.MajorLine);

    public IReadOnlyCollection<MigrationHold> All => _byMajorLine.Values;

    public static RefusedMigrations Of(IEnumerable<MigrationHold>? stored, MigrationHold? active) =>
        new(stored ?? (active is { IsRefusal: true } ? [active] : []));

    public MigrationHold? Find(int majorLine) => _byMajorLine.GetValueOrDefault(majorLine);

    public bool Refuses(PluginVersion target) => Find(target.MajorLine)?.Refuses(target) ?? false;

    public MigrationHold Add(MigrationHold hold)
    {
        var merged = hold.KeepHigherTargetOf(Find(hold.Target.MajorLine));
        _byMajorLine[hold.Target.MajorLine] = merged;
        return merged;
    }
}
