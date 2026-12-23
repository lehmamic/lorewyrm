using DmTool.Domain;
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
    public void EveryUseCaseHasItsOwnFolder() =>
        AssertAll(
            UseCases.Handlers,
            type => type.Namespace!.Split('.') is [.., "Commands" or "Queries", var useCase]
                    && type.Name.StartsWith(useCase, StringComparison.Ordinal),
            "lie in <Aggregate>/Commands|Queries/<UseCase>/");

    [Fact]
    public void UseCasesNeverReturnDomainEntities()
    {
        var entities = UseCases.OwnTypes(DomainAssembly).Where(IsEntity).ToArray();
        var responses = UseCases.OwnTypes(ApplicationAssembly)
            .Where(type => type.Name.EndsWith("Response", StringComparison.Ordinal));
        var violations = responses
            .SelectMany(response => response.GetProperties())
            .Where(property => property.PropertyType.GenericTypeArguments.Append(property.PropertyType).Any(entities.Contains))
            .Select(property => $"{property.DeclaringType!.FullName}.{property.Name}")
            .Concat(UseCases.Handlers
                .SelectMany(handler => handler.GetMethods())
                .Where(method => method.Name == "Handle"
                                 && method.ReturnType.GenericTypeArguments.Any(entities.Contains))
                .Select(method => method.DeclaringType!.FullName!))
            .ToArray();

        Assert.NotEmpty(entities);
        Assert.True(violations.Length == 0, "Map entities onto response records: " + string.Join(", ", violations));
    }

    [Fact]
    public void RepositoriesInTheInfrastructureAreInternal() =>
        Classes().That().Are(InfrastructureLayer).And().HaveNameEndingWith("Repository")
            .Should().NotBePublic()
            .Because("use cases reach persistence only through the ports in the application layer")
            .Check(Instance);

    private static bool IsEntity(Type type)
    {
        for (var candidate = type.BaseType; candidate is not null; candidate = candidate.BaseType)
        {
            if (candidate.IsGenericType && candidate.GetGenericTypeDefinition() == typeof(Entity<>))
            {
                return !type.IsAbstract;
            }
        }

        return false;
    }

    private static void AssertAll(IEnumerable<Type> types, Func<Type, bool> rule, string expectation)
    {
        var violations = types.Where(type => !rule(type)).Select(type => type.FullName).ToArray();

        Assert.True(violations.Length == 0, $"These types should {expectation}: {string.Join(", ", violations)}");
    }
}
