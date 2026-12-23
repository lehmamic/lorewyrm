using System.Security.Claims;
using System.Text.Json;
using DmTool.Application.Abstractions.Identity;
using DmTool.Domain.Users;

namespace DmTool.Server.Authentication;

internal sealed class HttpContextCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    internal const string UserIdItemKey = "dmtool.user.id";
    internal const string AdministratorRole = "administrator";
    internal const string PackagePublisherRole = "package-publisher";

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

    public bool IsEmailVerified => bool.TryParse(Claim(KeycloakClaimNames.EmailVerified), out var verified) && verified;

    public string? DisplayName => Claim(KeycloakClaimNames.Name) ?? Claim(KeycloakClaimNames.PreferredUsername);

    public bool IsAdministrator => IsAuthenticated && HasRealmRole(Claim(KeycloakClaimNames.RealmAccess), AdministratorRole);

    public bool IsPackagePublisher =>
        IsAuthenticated && HasRealmRole(Claim(KeycloakClaimNames.RealmAccess), PackagePublisherRole);

    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    private string? Claim(string type) => Principal?.FindFirstValue(type);

    private static bool HasRealmRole(string? realmAccess, string role)
    {
        if (realmAccess is null)
        {
            return false;
        }

        try
        {
            using var document = JsonDocument.Parse(realmAccess);
            return document.RootElement is { ValueKind: JsonValueKind.Object } root
                   && root.TryGetProperty("roles", out var roles)
                   && roles.ValueKind == JsonValueKind.Array
                   && roles.EnumerateArray().Any(item => item.ValueKind == JsonValueKind.String && item.ValueEquals(role));
        }
        catch (JsonException)
        {
            return false;
        }
    }
}
