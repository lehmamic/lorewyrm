using System.Reflection;
using System.Text.Json;
using ArchUnitNET.Domain.Dependencies;
using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Domain.Compendium;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class CompendiumTests
{
    [Fact]
    public void TheCompendiumModelDoesNotDependOnTheInfrastructure() =>
        Types().That().ResideInNamespaceMatching("^DmTool\\.(Domain|Application)\\.Compendium(\\..*)?$")
            .Should().NotDependOnAny(InfrastructureLayer)
            .AndShould().NotDependOnAny(ServerLayer)
            .Because("entries, sources, prerequisites and their use cases belong to Domain and Application")
            .Check(Instance);

    [Fact]
    public void TheCompendiumDomainKnowsNoJson()
    {
        var violations = ForbiddenMemberTypes.Find(
            UseCases.OwnTypes(DomainAssembly)
                .Where(type => type.Namespace?.StartsWith(typeof(CompendiumEntry).Namespace!, StringComparison.Ordinal) == true),
            typeof(JsonElement), typeof(JsonDocument));

        Assert.True(
            violations.Length == 0,
            "Prerequisites are parsed into specifications in the application layer: " + string.Join(", ", violations));
    }

    [Fact]
    public void ContentPacksAreAdapters() =>
        Classes().That().ImplementInterface(typeof(IContentPackSource))
            .Or().ImplementInterface(typeof(IPackageArchiveReader))
            .Should().Be(InfrastructureLayer)
            .AndShould().NotBePublic()
            .Because("where packs come from is decided outside the use cases")
            .Check(Instance);

    [Fact]
    public void WhichBooksAreOpenIsDecidedOnceInTheApplicationLayer()
    {
        var implementations = new[] { DomainAssembly, ApplicationAssembly, InfrastructureAssembly, ServerAssembly }
            .SelectMany(UseCases.OwnTypes)
            .Where(type => type.IsClass && type.IsAssignableTo(typeof(ICompendiumSourceAccess)))
            .ToArray();

        var implementation = Assert.Single(implementations);
        Assert.Equal(ApplicationAssembly, implementation.Assembly);
        Assert.False(implementation.IsPublic);
    }

    [Fact]
    public void EveryTypeThatReadsTheCompendiumAsksWhichBooksAreOpen()
    {
        var violations = UseCases.OwnTypes(ApplicationAssembly)
            .Where(type => type is { IsClass: true }
                           && type != typeof(ContentPackImporter)
                           && type != typeof(ContentPackRetirements)
                           && type != typeof(FacetRefresh)
                           && type != typeof(CompendiumEntryLookup)
                           && type != typeof(EntryReplacementCatalog))
            .Where(type => Takes(type, typeof(ICompendiumRepository))
                           || Takes(type, typeof(CompendiumEntryLookup))
                           || Takes(type, typeof(IBookContentRepository)))
            .Where(type => !Takes(type, typeof(ICompendiumSourceAccess)))
            .Select(type => type.FullName)
            .ToArray();

        Assert.True(
            violations.Length == 0,
            $"These types read the compendium or book text without {nameof(ICompendiumSourceAccess)}: {string.Join(", ", violations)}");
    }

    [Fact]
    public void CompendiumEntriesAreReadByIdOnlyThroughTheLookupThatFollowsReplacedIds()
    {
        Type[] allowed = [typeof(CompendiumEntryLookup), typeof(ContentPackImporter)];
        var callers = Instance.Types
            .Where(type => type.Dependencies
                .OfType<MethodCallDependency>()
                .Any(call => call.TargetMember.Name.StartsWith("FindByIdsAsync(", StringComparison.Ordinal)
                             && call.Target.FullName == typeof(ICompendiumRepository).FullName))
            .Select(type => type.FullName)
            .ToArray();

        Assert.Contains(callers, caller => IsOneOf(caller, allowed));
        var violations = callers.Where(caller => !IsOneOf(caller, allowed)).ToArray();
        Assert.True(
            violations.Length == 0,
            $"Read entries by id through {nameof(CompendiumEntryLookup)}: {string.Join(", ", violations)}");

        static bool IsOneOf(string caller, Type[] types) =>
            types.Any(type => caller == type.FullName || caller.StartsWith($"{type.FullName}+", StringComparison.Ordinal));
    }

    [Fact]
    public void TheServerReadsTheCompendiumOnlyThroughUseCases() =>
        Types().That().ResideInAssembly(ServerAssembly)
            .Should().NotDependOnAny(typeof(ICompendiumRepository), typeof(IBookContentRepository))
            .Because("the use cases check which books are open")
            .Check(Instance);

    [Fact]
    public void TheServerImportsContentPacksOnlyThroughTheCheckedUpload() =>
        Types().That().ResideInAssembly(ServerAssembly)
            .Should().NotDependOnAny(typeof(ImportContentPackCommand))
            .Because("UploadPackageCommand checks the realm role, ImportContentPackCommand does not")
            .Check(Instance);

    private static bool Takes(Type type, Type dependency) =>
        type.GetConstructors(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)
            .Any(constructor => constructor.GetParameters().Any(parameter => parameter.ParameterType == dependency));
}
