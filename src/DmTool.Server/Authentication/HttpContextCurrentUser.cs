using System.Security.Claims;
using DmTool.Application.Abstractions.Identity;

namespace DmTool.Server.Authentication;

internal sealed class HttpContextCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public string Subject =>
        Claim(KeycloakClaimNames.Subject)
        ?? throw new InvalidOperationException(
            "The token carries no 'sub' claim. In Keycloak it lives in the 'basic' client scope.");

    public string? Email => Claim(KeycloakClaimNames.Email);

    public string? DisplayName => Claim(KeycloakClaimNames.Name) ?? Claim(KeycloakClaimNames.PreferredUsername);

    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    private string? Claim(string type) => Principal?.FindFirstValue(type);
}
