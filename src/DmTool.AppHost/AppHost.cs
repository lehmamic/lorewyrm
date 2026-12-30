#pragma warning disable ASPIRECOMPUTE003

using Aspire.Hosting.Kubernetes.Resources;
using DmTool.AppHost;

var builder = DistributedApplication.CreateBuilder(args);

var isPublishing = builder.ExecutionContext.IsPublishMode;
var repositoryRoot = Path.GetFullPath(Path.Combine(builder.AppHostDirectory, "..", ".."));

if (!isPublishing && FetchedPlugins.Problem(repositoryRoot) is { } problem)
{
    Console.Error.WriteLine(problem);
    return 1;
}

var registry = builder.AddContainerRegistry("registry", "ghcr.io", "lehmamic/lorewyrm");

var k8s = builder
    .AddKubernetesEnvironment("k8s")
    .WithContainerRegistry(registry)
    .WithDashboard(false)
    .WithHelm(helm => helm.WithNamespace("lorewyrm"));

var webClientSecret = builder.AddParameter("web-client-secret", secret: true);

IResourceBuilder<IResourceWithConnectionString> database;
IResourceBuilder<IResourceWithConnectionString> mail;

if (isPublishing)
{
    database = builder.AddConnectionString(DeploymentSettings.DatabaseName);
    mail = builder.AddConnectionString(DeploymentSettings.MailConnectionName);
}
else
{
    var mongo = builder
        .AddMongoDB("mongo")
        .WithDataVolume()
        .WithLifetime(ContainerLifetime.Persistent);

    database = mongo.AddDatabase(DeploymentSettings.DatabaseName);

    var mailpit = builder
        .AddContainer("mailpit", "axllent/mailpit", "v1.21")
        .WithHttpEndpoint(port: 8025, targetPort: 8025, name: "ui")
        .WithEndpoint(port: 1025, targetPort: 1025, name: "smtp")
        .WithLifetime(ContainerLifetime.Persistent);

    var smtp = mailpit.GetEndpoint("smtp");

    mail = builder.AddConnectionString(
        DeploymentSettings.MailConnectionName,
        ReferenceExpression.Create(
            $"Endpoint=smtp://{smtp.Property(EndpointProperty.Host)}:{smtp.Property(EndpointProperty.Port)};From=noreply@lorewyrm.local"));
}

var server = builder
    .AddProject<Projects.DmTool_Server>("server")
    .WithReference(database)
    .WaitFor(database)
    .WithReference(mail)
    .WithEnvironment("App__PublicUrl", DeploymentSettings.PublicUrl(isPublishing))
    .WithEnvironment("Authentication__Keycloak__Authority", DeploymentSettings.KeycloakAuthority(isPublishing))
    .WithEnvironment("Authentication__Keycloak__WebClientSecret", webClientSecret)
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

if (!isPublishing && builder.Configuration["Compendium:PackPath"] is { Length: > 0 } packPath)
{
    server.WithEnvironment("Compendium__PackPath", packPath);
}

if (!isPublishing && builder.Configuration["RulePlugins:PreferPrereleases"] is { Length: > 0 } preferPrereleases)
{
    server.WithEnvironment("RulePlugins__PreferPrereleases", preferPrereleases);
}

if (!isPublishing)
{
    server.WithEnvironment("RulePlugins__BundlePath", Path.Combine(repositoryRoot, "src", "systems"));
}

var web = builder
    .AddViteApp("web", "../web")
    .WithEndpoint("http", endpoint =>
    {
        // Fixed, because Keycloak only accepts the redirect URIs registered for the realm lorewyrm-local.
        endpoint.Port = 5173;
        endpoint.IsProxied = false;
    })
    .WithReference(server)
    .WaitFor(server);

server.PublishWithContainerFiles(web, "./wwwroot");

if (isPublishing)
{
    // The generated Dockerfile builds src/web on its own and misses the npm workspaces in src/packages.
    web.WithAnnotation(
        new DockerfileBuildAnnotation(repositoryRoot, Path.Combine(repositoryRoot, "src", "web", "Dockerfile"), stage: null)
        {
            HasEntrypoint = false,
        },
        ResourceAnnotationMutationBehavior.Replace);
    // Cloudflare tunnel -> Traefik -> server: the server builds its redirect URIs from X-Forwarded-Proto.
    server
        .WithEnvironment("ASPNETCORE_FORWARDEDHEADERS_ENABLED", "true")
        .WithEnvironment("OTEL_EXPORTER_OTLP_ENDPOINT", DeploymentSettings.TelemetryCollector)
        .WithEnvironment("OTEL_EXPORTER_OTLP_PROTOCOL", "grpc")
        .WithEnvironment("OTEL_SERVICE_NAME", "lorewyrm")
        .PublishAsKubernetesService(service =>
        {
            service.Workload!.PodTemplate.Spec.ImagePullSecrets.Add(
                new LocalObjectReferenceV1 { Name = DeploymentSettings.RegistryPullSecret });
            service.KeepOldPodUntilReady("/health");
        });

    k8s.AddIngress("public")
        .WithIngressClass("traefik")
        .WithHostname(DeploymentSettings.PublicHostname)
        .WithPath("/", server.GetEndpoint("http"));
}

#if DEBUG
builder.UseVerificationSettings();
#endif

builder.Build().Run();
return 0;
