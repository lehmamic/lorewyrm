namespace DmTool.AppHost;

internal static class DeploymentSettings
{
    public const string DatabaseName = "dmtool";

    public const string PublicHostname = "lorewyrm.lehmamic.ch";

    private const string KeycloakUrl = "https://auth.lehmamic.ch";

    public static string KeycloakAuthority(bool isPublishing) =>
        $"{KeycloakUrl}/realms/{(isPublishing ? "lorewyrm" : "lorewyrm-local")}";
}
