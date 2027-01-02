using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure;
using DmTool.Infrastructure.Persistence.RulesContent;
using DmTool.Infrastructure.RuleEngine;
using DmTool.IntegrationTests.Persistence;
using DmTool.Testing;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private string _serverConnectionString = string.Empty;

    public static string SystemsFolder { get; } = Path.Combine(Repository.Root, "src", "systems");

    public static string DndPluginDist { get; } = Path.Combine(SystemsFolder, "dnd-2024", "dist");

    public static string DndPluginApi => FromDndManifest("api");

    public static PluginVersion DndPluginVersion => PluginVersion.From(FromDndManifest("version"));

    public string DatabaseName { get; init; } = MongoServer.NewDatabaseName();

    public string PackPath { get; init; } = SampleContentPack.Folder;

    public string BundlePath { get; init; } = SystemsFolder;

    public bool BundlesBringTheirCompendium { get; init; } = true;

    public IReadOnlyList<CollectionTraffic> Traffic { get; init; } = [];

    public IMongoDatabase Database => new MongoClient(ConnectionString).GetDatabase(DatabaseName);

    private string ConnectionString =>
        new MongoUrlBuilder(_serverConnectionString)
        {
            DatabaseName = DatabaseName,
            AuthenticationSource = "admin",
        }.ToMongoUrl().Url;

    public virtual async ValueTask InitializeAsync()
    {
        if (BundlePath == SystemsFolder && !File.Exists(Path.Combine(DndPluginDist, "manifest.json")))
        {
            throw new InvalidOperationException("The rule plugins are not fetched, run npm run plugins:fetch.");
        }

        _serverConnectionString = await MongoServer.StartAsync();
    }

    public async Task PublishStudioAsync(string version, string api)
    {
        await using var scope = Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<IPublishedStudioRepository>()
            .SaveAsync(new PublishedStudio(version, [ApiVersion.From(api)]), CancellationToken.None);
    }

    // For a write to the database behind the repositories, which the server would see only after a while
    public Task ChangeRulesContentAsync(Func<Task> write) => Services.GetRequiredService<RulesContentCache>().ChangeAsync(write);

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await MongoServer.DropAsync(DatabaseName);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting($"ConnectionStrings:{InfrastructureServiceCollectionExtensions.DatabaseConnectionName}", ConnectionString);
        builder.UseSetting("Authentication:Keycloak:Authority", "https://auth.example.com/realms/test");
        builder.UseSetting("Authentication:Keycloak:WebClientSecret", "test-secret");
        builder.UseSetting("Compendium:PackPath", PackPath);
        builder.UseSetting("RulePlugins:BundlePath", BundlePath);
        builder.UseSetting("StudioReleases:NewestUrl", "");

        builder.ConfigureServices(services =>
        {
            // Why: the time limit counts real time, so a busy runner stops plugins that do nothing wrong
            services.AddSingleton(new RuleEngineOptions { Timeout = TimeSpan.FromSeconds(30) });

            if (!BundlesBringTheirCompendium)
            {
                LeaveOutBundledCompendium(services);
            }

            if (Traffic.Count > 0)
            {
                var settings = MongoClientSettings.FromConnectionString(ConnectionString);
                settings.ClusterConfigurator = cluster =>
                {
                    foreach (var traffic in Traffic)
                    {
                        traffic.Subscribe(cluster);
                    }
                };
                services.AddSingleton<IMongoClient>(_ => new MongoClient(settings));
            }

            services.AddAuthentication()
                .AddScheme<AuthenticationSchemeOptions, TestAuthenticationHandler>(TestAuthenticationHandler.SchemeName, null);
            services.PostConfigure<AuthenticationOptions>(options =>
            {
                options.DefaultScheme = TestAuthenticationHandler.SchemeName;
                options.DefaultChallengeScheme = TestAuthenticationHandler.SchemeName;
            });
        });
    }

    private static string FromDndManifest(string property) =>
        JsonNode.Parse(File.ReadAllText(Path.Combine(DndPluginDist, "manifest.json")))![property]!.GetValue<string>();

    private static void LeaveOutBundledCompendium(IServiceCollection services)
    {
        var reader = services.Single(service => service.ServiceType == typeof(IRulePluginBundleSource));
        services.Remove(reader);
        services.AddSingleton<IRulePluginBundleSource>(provider => new BundlesWithoutCompendium(
            (IRulePluginBundleSource)ActivatorUtilities.CreateInstance(provider, reader.ImplementationType!)));
    }

    private sealed class BundlesWithoutCompendium(IRulePluginBundleSource bundles) : IRulePluginBundleSource
    {
        public async Task<IReadOnlyList<RulePluginBundle>> ListAsync(CancellationToken cancellationToken) =>
            [.. (await bundles.ListAsync(cancellationToken)).Select(bundle => bundle with { Compendium = [] })];
    }
}
