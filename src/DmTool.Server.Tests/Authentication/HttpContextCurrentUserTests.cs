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
