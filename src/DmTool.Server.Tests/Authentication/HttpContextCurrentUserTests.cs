using System.Security.Claims;
using DmTool.Domain.Users;
using DmTool.Server.Authentication;
using Microsoft.AspNetCore.Http;

namespace DmTool.Server.Tests.Authentication;

public sealed class HttpContextCurrentUserTests
{
    [Fact]
    public void ReadsTheUserIdResolvedByTheProvisioningMiddleware()
    {
        var context = AuthenticatedContext();
        var id = UserId.New();
        context.Items[HttpContextCurrentUser.UserIdItemKey] = id;

        Assert.Equal(id, CurrentUser(context).Id);
    }

    [Fact]
    public void FailsClearlyWhenTheUserWasNotProvisioned()
    {
        var exception = Assert.Throws<InvalidOperationException>(() => CurrentUser(AuthenticatedContext()).Id);

        Assert.Contains(nameof(UserProvisioningMiddleware), exception.Message);
    }

    [Fact]
    public void ReadsTheKeycloakClaims()
    {
        var currentUser = CurrentUser(AuthenticatedContext());

        Assert.True(currentUser.IsAuthenticated);
        Assert.Equal("sub-1", currentUser.Subject);
        Assert.Equal("Ada", currentUser.DisplayName);
        Assert.Equal("ada@example.com", currentUser.Email);
    }

    [Theory]
    [InlineData("""{"roles":["offline_access","administrator"]}""", true)]
    [InlineData("""{"roles":["offline_access"]}""", false)]
    [InlineData("""{"roles":"administrator"}""", false)]
    [InlineData("""{"roles":[1,null]}""", false)]
    [InlineData("""["administrator"]""", false)]
    [InlineData("administrator", false)]
    [InlineData(null, false)]
    public void ReadsTheAdministratorRoleOfTheRealm(string? realmAccess, bool expected)
    {
        var context = AuthenticatedContext();
        if (realmAccess is not null)
        {
            ((ClaimsIdentity)context.User.Identity!).AddClaim(new Claim("realm_access", realmAccess));
        }

        Assert.Equal(expected, CurrentUser(context).IsAdministrator);
    }

    [Theory]
    [InlineData("""{"roles":["offline_access","package-publisher"]}""", true)]
    [InlineData("""{"roles":["administrator"]}""", false)]
    [InlineData("""{"roles":"package-publisher"}""", false)]
    [InlineData("package-publisher", false)]
    [InlineData(null, false)]
    public void ReadsThePackagePublisherRoleOfTheRealm(string? realmAccess, bool expected)
    {
        var context = AuthenticatedContext();
        if (realmAccess is not null)
        {
            ((ClaimsIdentity)context.User.Identity!).AddClaim(new Claim("realm_access", realmAccess));
        }

        Assert.Equal(expected, CurrentUser(context).IsPackagePublisher);
    }

    [Fact]
    public void APackagePublisherIsNoAdministrator()
    {
        var context = AuthenticatedContext();
        ((ClaimsIdentity)context.User.Identity!).AddClaim(new Claim("realm_access", """{"roles":["package-publisher"]}"""));

        Assert.False(CurrentUser(context).IsAdministrator);
    }

    [Theory]
    [InlineData("true", true)]
    [InlineData("True", true)]
    [InlineData("false", false)]
    [InlineData("yes", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void TrustsAnEmailOnlyWhenItIsVerified(string? claim, bool expected)
    {
        var context = AuthenticatedContext();
        if (claim is not null)
        {
            ((ClaimsIdentity)context.User.Identity!).AddClaim(new Claim("email_verified", claim));
        }

        Assert.Equal(expected, CurrentUser(context).IsEmailVerified);
    }

    private static HttpContextCurrentUser CurrentUser(HttpContext context) =>
        new(new HttpContextAccessor { HttpContext = context });

    private static DefaultHttpContext AuthenticatedContext() =>
        new()
        {
            User = new ClaimsPrincipal(new ClaimsIdentity(
                [new Claim("sub", "sub-1"), new Claim("name", "Ada"), new Claim("email", "ada@example.com")],
                authenticationType: "Test")),
        };
}
