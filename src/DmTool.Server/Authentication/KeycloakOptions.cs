namespace DmTool.Server.Authentication;

internal sealed class KeycloakOptions
{
    public const string SectionName = "Authentication:Keycloak";

    public string Authority { get; init; } = string.Empty;

    public string Audience { get; init; } = "lorewyrm-api";

    public string WebClientId { get; init; } = "lorewyrm-web";

    public string WebClientSecret { get; init; } = string.Empty;
}
