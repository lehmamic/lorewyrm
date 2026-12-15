using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class ConventionTests
{
    [Fact]
    public void CommandsEndWithCommand() =>
        AssertAll(UseCases.Commands, type => type.Name.EndsWith("Command", StringComparison.Ordinal), "end with 'Command'");

    [Fact]
    public void QueriesEndWithQuery() =>
        AssertAll(UseCases.Queries, type => type.Name.EndsWith("Query", StringComparison.Ordinal), "end with 'Query'");

    [Fact]
    public void HandlersAreSealedAndEndWithHandler() =>
        AssertAll(
            UseCases.Handlers,
            type => type.IsSealed && type.Name.EndsWith("Handler", StringComparison.Ordinal),
            "be sealed and end with 'Handler'");

    [Fact]
    public void RepositoriesInTheInfrastructureAreInternal() =>
        Classes().That().Are(InfrastructureLayer).And().HaveNameEndingWith("Repository")
            .Should().NotBePublic()
            .Because("use cases reach persistence only through the ports in the application layer")
            .Check(Instance);

    private static void AssertAll(IEnumerable<Type> types, Func<Type, bool> rule, string expectation)
    {
        var violations = types.Where(type => !rule(type)).Select(type => type.FullName).ToArray();

        Assert.True(violations.Length == 0, $"These types should {expectation}: {string.Join(", ", violations)}");
    }
}
