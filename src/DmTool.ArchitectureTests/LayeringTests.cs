using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class LayeringTests
{
    [Fact]
    public void DomainDoesNotDependOnAnyOtherLayer() =>
        Types().That().Are(DomainLayer)
            .Should().NotDependOnAny(ApplicationLayer)
            .AndShould().NotDependOnAny(InfrastructureLayer)
            .AndShould().NotDependOnAny(ServerLayer)
            .Because("the domain is the innermost layer and knows nothing about the layers around it")
            .Check(Instance);

    [Fact]
    public void ApplicationDoesNotDependOnInfrastructureOrServer() =>
        Types().That().Are(ApplicationLayer)
            .Should().NotDependOnAny(InfrastructureLayer)
            .AndShould().NotDependOnAny(ServerLayer)
            .Because("use cases talk to ports, not to the adapters implementing them")
            .Check(Instance);

    [Fact]
    public void InfrastructureDoesNotDependOnServer() =>
        Types().That().Are(InfrastructureLayer)
            .Should().NotDependOnAny(ServerLayer)
            .Because("adapters must stay reusable from any composition root, not just the HTTP one")
            .Check(Instance);
}
