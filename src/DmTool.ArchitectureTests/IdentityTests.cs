using System.Security.Claims;
using DmTool.Application.Abstractions.Identity;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class IdentityTests
{
    [Fact]
    public void TheCurrentUserIsResolvedInTheServer() =>
        Classes().That().ImplementInterface(typeof(ICurrentUser))
            .Should().Be(ServerLayer)
            .Because("only the HTTP layer knows the token; the use cases see the user through the port")
            .Check(Instance);

    [Fact]
    public void DomainAndApplicationKnowNoClaims()
    {
        var violations = ForbiddenMemberTypes.Find(
            UseCases.OwnTypes(DomainAssembly).Concat(UseCases.OwnTypes(ApplicationAssembly)),
            typeof(ClaimsPrincipal), typeof(ClaimsIdentity), typeof(Claim));

        Assert.True(
            violations.Length == 0,
            "Claims are a detail of the authentication; use ICurrentUser instead: " + string.Join(", ", violations));
    }
}
