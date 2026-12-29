using ArchUnitNET.Domain.Dependencies;
using DmTool.Application.Characters;
using DmTool.Application.Compendium;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class CharacterRightsTests
{
    private static readonly (string Type, string Method)[] ReadRights =
    [
        (typeof(CharacterAccess).FullName!, nameof(CharacterAccess.CanRead)),
        (typeof(CharacterAccess).FullName!, nameof(CharacterAccess.AuthorizeReadAsync)),
        (typeof(CharacterLoader).FullName!, nameof(CharacterLoader.LoadForReadAsync)),
    ];

    private static readonly string[] SharedReaders =
        [typeof(CharacterAccess).FullName!, typeof(CharacterLoader).FullName!, typeof(ReferencingObjectDescriber).FullName!];

    [Fact]
    public void OnlyQueriesAreSatisfiedWithTheRightToReadACharacter()
    {
        var callers = Instance.Types
            .Where(type => type.Dependencies.OfType<MethodCallDependency>().Any(call => ReadRights.Any(right =>
                call.Target.FullName == right.Type
                && call.TargetMember.Name.StartsWith($"{right.Method}(", StringComparison.Ordinal))))
            .Select(type => type.FullName)
            .ToArray();

        Assert.Contains(callers, IsQuery);
        var violations = callers
            .Where(caller => !IsQuery(caller) && !SharedReaders.Any(reader =>
                caller == reader || caller.StartsWith($"{reader}+", StringComparison.Ordinal)))
            .ToArray();
        Assert.True(
            violations.Length == 0,
            $"Fellow players may read a character, but not change it. Use {nameof(CharacterLoader.LoadForEditAsync)}, "
            + $"{nameof(CharacterAccess.AuthorizeEditAsync)} or {nameof(CharacterAccess.CanEdit)}: {string.Join(", ", violations)}");

        static bool IsQuery(string caller) => caller.Contains(".Queries.", StringComparison.Ordinal);
    }
}
