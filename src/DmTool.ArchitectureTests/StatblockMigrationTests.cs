using ArchUnitNET.Domain;
using ArchUnitNET.Domain.Dependencies;
using DmTool.Application.Migrations;
using DmTool.Application.Statblocks;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.ArchitectureTests;

public sealed class StatblockMigrationTests
{
    private static readonly string StatblockType = typeof(Statblock).FullName!;
    private static readonly string MapperType = typeof(StatblockResponse).Namespace + ".StatblockMapper";
    private static readonly string[] MigratingTypes =
        [typeof(StatblockMigrator).FullName!, typeof(StatblockResolver).FullName!];

    private static readonly string[] VersionChanges =
    [
        nameof(Statblock.KeepDataFor), nameof(Character.KeepStateFor),
        nameof(Statblock.Migrate), nameof(Statblock.TakeMigrationBack),
    ];

    [Fact]
    public void WhoeverWorksWithTheStateLoadsTheStatblockMigrated()
    {
        var readers = SolutionArchitecture.Instance.Classes
            .Where(type => type.FullName.StartsWith("DmTool.Application.", StringComparison.Ordinal)
                           && type.Namespace.FullName != typeof(StatblockMigrator).Namespace
                           && type.FullName != MapperType)
            .Where(type => Calls(type, StatblockType, "get_Data") || Calls(type, MapperType, "ToResponse"))
            .Where(type => !Calls(type, StatblockType, nameof(Statblock.Create)))
            .ToArray();

        var violations = readers.Where(type => !LoadsMigrated(type)).Select(type => type.FullName).ToArray();

        Assert.NotEmpty(readers);
        Assert.True(
            violations.Length == 0,
            $"These types read the state of a stat block that may be outdated. Load it through {nameof(StatblockMigrator)} "
            + $"or {nameof(StatblockResolver)}: " + string.Join(", ", violations));
    }

    [Fact]
    public void OnlyMigrationsMoveTheStateVersion()
    {
        var callers = SolutionArchitecture.Instance.Classes
            .Where(type => !type.FullName.StartsWith("DmTool.Domain.", StringComparison.Ordinal))
            .Where(type => MovesTheStateVersion(type, typeof(Statblock)) || MovesTheStateVersion(type, typeof(Character)))
            .ToArray();
        var violations = callers
            .Where(type => type.Namespace.FullName != typeof(StatblockMigrator).Namespace)
            .Select(type => type.FullName)
            .ToArray();

        Assert.NotEmpty(callers);
        Assert.True(
            violations.Length == 0,
            "Only the types in DmTool.Application.Migrations change the state version: " + string.Join(", ", violations));
    }

    private static bool MovesTheStateVersion(IType type, Type owner) =>
        VersionChanges.Any(change => Calls(type, owner.FullName!, change));

    private static bool Calls(IType type, string owner, string member) =>
        type.Dependencies.OfType<MethodCallDependency>().Any(dependency =>
            dependency.Target.FullName == owner && dependency.TargetMember.Name.StartsWith(member + "(", StringComparison.Ordinal));

    private static bool LoadsMigrated(Class type) =>
        type.Constructors.SelectMany(constructor => constructor.Parameters)
            .Any(parameter => MigratingTypes.Contains(parameter.FullName, StringComparer.Ordinal)
                              && parameter.FullName != type.FullName);
}
