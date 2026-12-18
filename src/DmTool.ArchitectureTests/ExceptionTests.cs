using System.Reflection;
using System.Runtime.CompilerServices;
using DmTool.Domain;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class ExceptionTests
{
    [Fact]
    public void OnlyTheDomainCreatesDomainExceptions()
    {
        Assert.All(
            typeof(DomainException).GetConstructors(
                BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic),
            constructor => Assert.True(
                constructor.IsAssembly, "The constructor of DomainException is internal, so no other layer can throw it."));

        var friends = DomainAssembly.GetCustomAttributes<InternalsVisibleToAttribute>()
            .Select(attribute => new AssemblyName(attribute.AssemblyName).Name);

        Assert.Empty(friends.Intersect(
            new[] { ApplicationAssembly, InfrastructureAssembly, ServerAssembly }.Select(assembly => assembly.GetName().Name)));
    }
}
