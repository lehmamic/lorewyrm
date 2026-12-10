namespace DmTool.AppHost;

internal static class DeploymentSettings
{
    public const string DatabaseName = "dmtool";

    public const string MailConnectionName = "mail";

    public const string PublicHostname = "lorewyrm.lehmamic.ch";

    public const string RegistryPullSecret = "registry-ghcr";

    private const string KeycloakUrl = "https://auth.lehmamic.ch";

    public static string KeycloakAuthority(bool isPublishing) =>
        $"{KeycloakUrl}/realms/{(isPublishing ? "lorewyrm" : "lorewyrm-local")}";
}
