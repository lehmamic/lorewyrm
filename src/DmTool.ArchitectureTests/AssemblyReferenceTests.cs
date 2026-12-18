using System.Reflection;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class AssemblyReferenceTests
{
    private static readonly string[] FrameworkPrefixes = ["System", "netstandard", "mscorlib"];

    [Fact]
    public void DomainReferencesNothingButTheFrameworkAndItsModellingTools()
    {
        var allowed = FrameworkPrefixes.Concat(["NodaTime", "Vogen"]).ToArray();

        var unexpected = ReferencedAssemblyNames(DomainAssembly)
            .Where(name => !allowed.Any(prefix => IsOrStartsWith(name, prefix)))
            .ToArray();

        Assert.True(
            unexpected.Length == 0,
            $"The domain must stay free of dependencies (ADR-001), but references: {string.Join(", ", unexpected)}");
    }

    [Fact]
    public void ApplicationDoesNotReferencePersistenceOrWebPackages() =>
        AssertDoesNotReference(ApplicationAssembly, "MongoDB", "Microsoft.AspNetCore");

    [Fact]
    public void InfrastructureDoesNotReferenceWebPackages() =>
        AssertDoesNotReference(InfrastructureAssembly, "Microsoft.AspNetCore");

    [Fact]
    public void OnlyTheServerReferencesGraphQLPackages()
    {
        AssertDoesNotReference(DomainAssembly, "HotChocolate", "GreenDonut");
        AssertDoesNotReference(ApplicationAssembly, "HotChocolate", "GreenDonut");
        AssertDoesNotReference(InfrastructureAssembly, "HotChocolate", "GreenDonut");
    }

    [Fact]
    public void OnlyTheInfrastructureReferencesTheScriptEngine()
    {
        AssertDoesNotReference(DomainAssembly, "Jint", "Acornima");
        AssertDoesNotReference(ApplicationAssembly, "Jint", "Acornima");
        AssertDoesNotReference(ServerAssembly, "Jint", "Acornima");
    }

    [Fact]
    public void OnlyTheInfrastructureReferencesTheMailPackages()
    {
        AssertDoesNotReference(DomainAssembly, "MailKit", "MimeKit");
        AssertDoesNotReference(ApplicationAssembly, "MailKit", "MimeKit");
        AssertDoesNotReference(ServerAssembly, "MailKit", "MimeKit");
    }

    [Fact]
    public void ApplicationDoesNotReferenceAuthenticationPackages() =>
        AssertDoesNotReference(
            ApplicationAssembly, "Microsoft.IdentityModel", "System.IdentityModel");

    [Fact]
    public void InfrastructureDoesNotReferenceAuthenticationPackages() =>
        AssertDoesNotReference(
            InfrastructureAssembly, "Microsoft.IdentityModel", "System.IdentityModel");

    private static void AssertDoesNotReference(Assembly assembly, params string[] forbiddenPrefixes)
    {
        var violations = ReferencedAssemblyNames(assembly)
            .Where(name => forbiddenPrefixes.Any(prefix => IsOrStartsWith(name, prefix)))
            .ToArray();

        Assert.True(
            violations.Length == 0,
            $"{assembly.GetName().Name} must not reference: {string.Join(", ", violations)}");
    }

    private static IEnumerable<string> ReferencedAssemblyNames(Assembly assembly) =>
        assembly.GetReferencedAssemblies().Select(reference => reference.Name!);

    private static bool IsOrStartsWith(string name, string prefix) =>
        name == prefix || name.StartsWith($"{prefix}.", StringComparison.Ordinal);
}
