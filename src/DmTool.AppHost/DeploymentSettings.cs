namespace DmTool.AppHost;

internal static class DeploymentSettings
{
    public const string DatabaseName = "dmtool";

    public const string MailConnectionName = "mail";

    public const string PublicHostname = "lorewyrm.lehmamic.ch";

    public const string RegistryPullSecret = "registry-ghcr";

    public const string TelemetryCollector = "http://alloy.telemetry.svc.cluster.local:4317";

    private const string LocalWebUrl = "http://localhost:5173";

    private const string KeycloakUrl = "https://auth.lehmamic.ch";

    public static string KeycloakAuthority(bool isPublishing) =>
        $"{KeycloakUrl}/realms/{(isPublishing ? "lorewyrm" : "lorewyrm-local")}";

    public static string PublicUrl(bool isPublishing) => isPublishing ? $"https://{PublicHostname}" : LocalWebUrl;
}
