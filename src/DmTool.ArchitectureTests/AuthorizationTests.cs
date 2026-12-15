using System.Reflection;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class AuthorizationTests
{
    [Fact]
    public void UseCasesExist() => Assert.NotEmpty(UseCases.Handlers);

    [Fact]
    public void EveryHandlerChecksPermissionsThroughThePolicy()
    {
        var withoutPolicy = UseCases.Handlers
            .Where(handler => handler.GetCustomAttribute<AllowWithoutResourceAuthorizationAttribute>() is null)
            .Where(handler => !handler.GetConstructors()
                .Any(constructor => constructor.GetParameters()
                    .Any(parameter => parameter.ParameterType == typeof(IAuthorizationPolicy))))
            .Select(handler => handler.FullName)
            .ToArray();

        Assert.True(
            withoutPolicy.Length == 0,
            $"These handlers neither take {nameof(IAuthorizationPolicy)} nor are marked with "
            + $"[{nameof(AllowWithoutResourceAuthorizationAttribute)}(reason)]: {string.Join(", ", withoutPolicy)}");
    }

    [Fact]
    public void EveryExemptionNamesItsReason()
    {
        var withoutReason = UseCases.OwnTypes(ApplicationAssembly)
            .Where(type => type.GetCustomAttribute<AllowWithoutResourceAuthorizationAttribute>() is { } attribute
                           && string.IsNullOrWhiteSpace(attribute.Reason))
            .Select(type => type.FullName)
            .ToArray();

        Assert.True(
            withoutReason.Length == 0,
            $"[{nameof(AllowWithoutResourceAuthorizationAttribute)}] needs a reason: {string.Join(", ", withoutReason)}");
    }

    [Fact]
    public void ResponsesNeverCarryUnrevealedSecrets()
    {
        var responses = UseCases.OwnTypes(ApplicationAssembly)
            .Where(type => type.Name.EndsWith("Response", StringComparison.Ordinal));

        var violations = ForbiddenMemberTypes.Find(responses, typeof(GameMasterSecret<>));

        Assert.True(
            violations.Length == 0,
            "Secrets reach a response only through IAuthorizationPolicy.Reveal, as plain nullable values: "
            + string.Join(", ", violations));
    }

    [Fact]
    public void TheServerNeverSeesUnrevealedSecrets()
    {
        var violations = ForbiddenMemberTypes.Find(UseCases.OwnTypes(ServerAssembly), typeof(GameMasterSecret<>));

        Assert.True(
            violations.Length == 0,
            "GraphQL and MCP get secrets already revealed by the application layer: " + string.Join(", ", violations));
    }
}
