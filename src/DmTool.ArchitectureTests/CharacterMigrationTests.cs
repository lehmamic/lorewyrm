using DmTool.Application.Characters;
using DmTool.Application.RulePlugins;

namespace DmTool.ArchitectureTests;

public sealed class CharacterMigrationTests
{
    private static readonly Type[] ReadersOfTheState =
        [typeof(CharacterCalculator), typeof(CharacterRuleEngine), typeof(CharacterOptions)];

    [Fact]
    public void HandlersThatWorkWithTheStateLoadTheCharacterMigrated()
    {
        var handlers = UseCases.Handlers
            .Where(handler => handler.Namespace!.StartsWith("DmTool.Application.Characters.", StringComparison.Ordinal))
            .Select(handler => (Name: handler.FullName, Parameters: handler.GetConstructors()
                .SelectMany(constructor => constructor.GetParameters())
                .Select(parameter => parameter.ParameterType)
                .ToArray()))
            .Where(handler => handler.Parameters.Intersect(ReadersOfTheState).Any())
            .ToArray();

        var violations = handlers
            .Where(handler => !handler.Parameters.Contains(typeof(CharacterLoader)))
            .Select(handler => handler.Name)
            .ToArray();

        Assert.NotEmpty(handlers);
        Assert.True(
            violations.Length == 0,
            $"These handlers read the state of a character without {nameof(CharacterLoader)}, which migrates it first: "
            + string.Join(", ", violations));
    }
}
