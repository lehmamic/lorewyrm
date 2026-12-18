using System.Text.Json;
using DmTool.Application.Abstractions.Compendium;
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
    public void ContentPacksAndSourceAccessAreAdapters() =>
        Classes().That().ImplementInterface(typeof(IContentPackSource))
            .Or().ImplementInterface(typeof(IContentPackArchiveReader))
            .Or().ImplementInterface(typeof(ICompendiumSourceAccess))
            .Should().Be(InfrastructureLayer)
            .AndShould().NotBePublic()
            .Because("where packs come from and which books are unlocked are decided outside the use cases")
            .Check(Instance);

    [Fact]
    public void TheServerImportsContentPacksOnlyThroughTheCheckedUpload() =>
        Types().That().ResideInAssembly(ServerAssembly)
            .Should().NotDependOnAny(typeof(ImportContentPackCommand))
            .Because("UploadContentPackCommand checks the administrator, ImportContentPackCommand does not")
            .Check(Instance);
}
