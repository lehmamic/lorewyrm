using System.Reflection;
using Mediator;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

internal static class UseCases
{
    private static readonly Type[] HandlerInterfaces =
    [
        typeof(ICommandHandler<,>), typeof(ICommandHandler<>), typeof(IQueryHandler<,>), typeof(IRequestHandler<,>),
        typeof(IRequestHandler<>),
    ];

    public static readonly Type[] Handlers =
    [
        .. OwnTypes(ApplicationAssembly).Where(type => type is { IsClass: true, IsAbstract: false } && Implements(type, HandlerInterfaces)),
    ];

    public static readonly Type[] Commands =
    [
        .. OwnTypes(ApplicationAssembly).Where(type => Implements(type, typeof(ICommand<>), typeof(ICommand))),
    ];

    public static readonly Type[] Queries =
    [
        .. OwnTypes(ApplicationAssembly).Where(type => Implements(type, typeof(IQuery<>))),
    ];

    public static IEnumerable<Type> OwnTypes(Assembly assembly) =>
        assembly.GetTypes().Where(type => type.Namespace?.StartsWith("DmTool.", StringComparison.Ordinal) == true);

    private static bool Implements(Type type, params Type[] interfaces) =>
        type.GetInterfaces().Any(implemented =>
            interfaces.Contains(implemented.IsGenericType ? implemented.GetGenericTypeDefinition() : implemented));
}
