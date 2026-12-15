using System.Security.Claims;
using DmTool.Application.Abstractions.Identity;
using DmTool.Domain.Users;

namespace DmTool.Server.Authentication;

internal sealed class HttpContextCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    internal const string UserIdItemKey = "dmtool.user.id";

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public string Subject =>
        Claim(KeycloakClaimNames.Subject)
        ?? throw new InvalidOperationException(
            "The token carries no 'sub' claim. In Keycloak it lives in the 'basic' client scope.");

    public UserId Id =>
        accessor.HttpContext?.Items.TryGetValue(UserIdItemKey, out var id) == true && id is UserId userId
            ? userId
            : throw new InvalidOperationException(
                $"No user id on the request. {nameof(UserProvisioningMiddleware)} resolves it and has to run after "
                + "UseAuthorization().");

    public string? Email => Claim(KeycloakClaimNames.Email);

    public string? DisplayName => Claim(KeycloakClaimNames.Name) ?? Claim(KeycloakClaimNames.PreferredUsername);

    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    private string? Claim(string type) => Principal?.FindFirstValue(type);
}
