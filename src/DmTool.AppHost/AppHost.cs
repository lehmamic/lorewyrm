#pragma warning disable ASPIRECOMPUTE003

using Aspire.Hosting.Kubernetes.Resources;
using DmTool.AppHost;

var builder = DistributedApplication.CreateBuilder(args);

var registry = builder.AddContainerRegistry("registry", "ghcr.io", "lehmamic/lorewyrm");

var k8s = builder
    .AddKubernetesEnvironment("k8s")
    .WithContainerRegistry(registry)
    .WithHelm(helm => helm.WithNamespace("lorewyrm"));

var webClientSecret = builder.AddParameter("web-client-secret", secret: true);

var isPublishing = builder.ExecutionContext.IsPublishMode;

IResourceBuilder<IResourceWithConnectionString> database;

if (isPublishing)
{
    database = builder.AddConnectionString(DeploymentSettings.DatabaseName);
}
else
{
    var mongo = builder
        .AddMongoDB("mongo")
        .WithDataVolume()
        .WithLifetime(ContainerLifetime.Persistent);

    database = mongo.AddDatabase(DeploymentSettings.DatabaseName);
}

var server = builder
    .AddProject<Projects.DmTool_Server>("server")
    .WithReference(database)
    .WaitFor(database)
    .WithEnvironment("Authentication__Keycloak__Authority", DeploymentSettings.KeycloakAuthority(isPublishing))
    .WithEnvironment("Authentication__Keycloak__WebClientSecret", webClientSecret)
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

if (!isPublishing)
{
    if (builder.Configuration["Compendium:PackPath"] is { Length: > 0 } packPath)
    {
        server.WithEnvironment("Compendium__PackPath", packPath);
    }

    server.WithEnvironment(
        "Compendium__UnlockedSources",
        builder.Configuration["Compendium:UnlockedSources"] ?? DeploymentSettings.LocallyUnlockedSources);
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
    var repositoryRoot = Path.GetFullPath(Path.Combine(builder.AppHostDirectory, "..", ".."));
    web.WithAnnotation(
        new DockerfileBuildAnnotation(repositoryRoot, Path.Combine(repositoryRoot, "src", "web", "Dockerfile"), stage: null)
        {
            HasEntrypoint = false,
        },
        ResourceAnnotationMutationBehavior.Replace);
    // Cloudflare tunnel -> Traefik -> server: the server builds its redirect URIs from X-Forwarded-Proto.
    server
        .WithEnvironment("ASPNETCORE_FORWARDEDHEADERS_ENABLED", "true")
        .PublishAsKubernetesService(service =>
            service.Workload!.PodTemplate.Spec.ImagePullSecrets.Add(
                new LocalObjectReferenceV1 { Name = DeploymentSettings.RegistryPullSecret }));

    k8s.AddIngress("public")
        .WithIngressClass("traefik")
        .WithHostname(DeploymentSettings.PublicHostname)
        .WithPath("/", server.GetEndpoint("http"));
}

builder.Build().Run();
