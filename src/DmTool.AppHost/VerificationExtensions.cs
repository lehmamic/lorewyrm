#if DEBUG
using Aspire.Hosting.JavaScript;

namespace DmTool.AppHost;

internal static class VerificationExtensions
{
    // Turns the finished stack into a throwaway one for tooling/verify. Does nothing without its settings.
    public static void UseVerificationSettings(this IDistributedApplicationBuilder builder)
    {
        if (builder.ExecutionContext.IsPublishMode || VerificationSettings.From(builder.Configuration) is not { } settings)
        {
            return;
        }

        builder.Find<MongoDBServerResource>("mongo").WithoutKeptData().WithFixedPort("tcp", settings.MongoPort);
        builder
            .Find<ContainerResource>("mailpit")
            .WithoutKeptData()
            .WithFixedPort("ui", settings.MailpitPort)
            .WithFixedPort("smtp", settings.SmtpPort);
        builder
            .Find<ProjectResource>("server")
            .WithFixedPort("http", settings.ServerPort)
            .WithEnvironment("SessionMails__QuietPeriod", "00:00:05")
            .WithEnvironment("StudioReleases__NewestUrl", settings.StudioReleaseUrl)
            .WithLocalSignIn(settings);
        builder.Find<ViteAppResource>("web").WithFixedPort("http", settings.WebPort).WithBuiltApp(settings);
    }

    private static IResourceBuilder<T> Find<T>(this IDistributedApplicationBuilder builder, string name)
        where T : IResource =>
        builder.CreateResourceBuilder(builder.Resources.OfType<T>().Single(resource => resource.Name == name));

    private static IResourceBuilder<T> WithoutKeptData<T>(this IResourceBuilder<T> container)
        where T : ContainerResource
    {
        foreach (var mount in container.Resource.Annotations.OfType<ContainerMountAnnotation>().ToList())
        {
            container.Resource.Annotations.Remove(mount);
        }

        return container.WithLifetime(ContainerLifetime.Session);
    }

    // Without a proxy, because "aspire start --isolated" replaces the ports of a proxy.
    private static IResourceBuilder<T> WithFixedPort<T>(this IResourceBuilder<T> resource, string endpointName, int port)
        where T : IResourceWithEndpoints =>
        resource.WithEndpoint(endpointName, endpoint =>
        {
            endpoint.Port = port;
            endpoint.IsProxied = false;
        });

    private static void WithLocalSignIn(this IResourceBuilder<ProjectResource> server, VerificationSettings settings) =>
        server
            .WithEnvironment("App__PublicUrl", settings.WebUrl)
            .WithEnvironment("Authentication__Keycloak__Authority", settings.Issuer)
            .WithEnvironment("Authentication__Schemes__Bearer__RequireHttpsMetadata", "false")
            .WithEnvironment("Authentication__Schemes__Bearer__ValidIssuer", settings.Issuer)
            .WithEnvironment("Authentication__Schemes__Bearer__ValidAudiences__0", "lorewyrm-api")
            .WithEnvironment("Authentication__Schemes__OpenIdConnect__RequireHttpsMetadata", "false");

    // The build and not the dev server, because the build is what people get.
    private static void WithBuiltApp(this IResourceBuilder<ViteAppResource> web, VerificationSettings settings) =>
        web.WithNpm(install: false)
            .WithRunScript("preview")
            .WithArgs("--outDir", settings.WebFolder, "--strictPort", "--bypass-lock")
            .WithHttpHealthCheck("/");
}
#endif
