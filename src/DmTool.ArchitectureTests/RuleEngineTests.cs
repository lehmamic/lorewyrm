using ArchUnitNET.Domain;
using ArchUnitNET.Loader;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins.Commands.InstallBundledRulePlugins;
using DmTool.Application.RulePlugins.Commands.InstallRulePlugin;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class RuleEngineTests
{
    private const string ScriptEngineNamespaces = "^(Jint|Acornima)(\\..*)?$";

    private static readonly Architecture WithScriptEngine = new ArchLoader()
        .LoadAssemblies(
            DomainAssembly,
            ApplicationAssembly,
            InfrastructureAssembly,
            ServerAssembly,
            typeof(Jint.Engine).Assembly,
            typeof(Acornima.Ast.Script).Assembly)
        .Build();

    private static readonly IObjectProvider<IType> ScriptEngineTypes =
        Types().That().ResideInNamespaceMatching(ScriptEngineNamespaces).As("the script engine (Jint)");

    [Fact]
    public void OnlyTheRuleEngineAdapterUsesTheScriptEngine() =>
        Types().That().ResideInNamespaceMatching("^DmTool(\\..*)?$").And().DependOnAny(ScriptEngineTypes)
            .Should().ResideInNamespace("DmTool.Infrastructure.RuleEngine")
            .AndShould().NotBePublic()
            .Because("Jint is a thin, replaceable adapter behind IRuleEngine")
            .Check(WithScriptEngine);

    [Fact]
    public void TheRulePluginModelDoesNotDependOnTheInfrastructure() =>
        Types().That().ResideInNamespaceMatching("^DmTool\\.(Domain|Application)\\.RulePlugins(\\..*)?$")
            .Should().NotDependOnAny(InfrastructureLayer)
            .AndShould().NotDependOnAny(ServerLayer)
            .Because("rule plugins, versions, compatibility and their use cases belong to Domain and Application")
            .Check(Instance);

    [Fact]
    public void TheServerInstallsRulePluginsOnlyThroughTheCheckedUpload() =>
        Types().That().ResideInAssembly(ServerAssembly)
            .Should().NotDependOnAny(typeof(InstallRulePluginCommand), typeof(InstallBundledRulePluginsCommand))
            .Because("UploadPackageCommand checks the golden cases and the realm role before it installs")
            .Check(Instance);

    [Fact]
    public void ThePortLivesInTheApplicationLayer() =>
        Assert.Equal(ApplicationAssembly, typeof(IRuleEngine).Assembly);

    [Fact]
    public void TheAdapterImplementsThePort()
    {
        var adapters = InfrastructureAssembly.GetTypes().Where(type => typeof(IRuleEngine).IsAssignableFrom(type)).ToArray();

        Assert.Single(adapters);
        Assert.False(adapters[0].IsPublic);
    }
}
