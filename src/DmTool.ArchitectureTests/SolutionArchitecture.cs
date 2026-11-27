using ArchUnitNET.Domain;
using ArchUnitNET.Loader;
using DmTool.Application;
using DmTool.Domain;
using DmTool.Infrastructure;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using Assembly = System.Reflection.Assembly;

namespace DmTool.ArchitectureTests;

internal static class SolutionArchitecture
{
    public static readonly Assembly DomainAssembly = typeof(DomainException).Assembly;
    public static readonly Assembly ApplicationAssembly = typeof(ApplicationServiceCollectionExtensions).Assembly;
    public static readonly Assembly InfrastructureAssembly = typeof(InfrastructureServiceCollectionExtensions).Assembly;
    public static readonly Assembly ServerAssembly = typeof(Program).Assembly;

    public static readonly Architecture Instance = new ArchLoader()
        .LoadAssemblies(DomainAssembly, ApplicationAssembly, InfrastructureAssembly, ServerAssembly)
        .Build();

    public static readonly IObjectProvider<IType> DomainLayer =
        Types().That().ResideInAssembly(DomainAssembly).As("the domain layer");

    public static readonly IObjectProvider<IType> ApplicationLayer =
        Types().That().ResideInAssembly(ApplicationAssembly).As("the application layer");

    public static readonly IObjectProvider<IType> InfrastructureLayer =
        Types().That().ResideInAssembly(InfrastructureAssembly).As("the infrastructure layer");

    public static readonly IObjectProvider<IType> ServerLayer =
        Types().That().ResideInAssembly(ServerAssembly).As("the server layer");
}
