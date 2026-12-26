using System.Text.Json.Nodes;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure;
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

    public static string DndPluginApi => JsonNode.Parse(File.ReadAllText(Path.Combine(DndPluginDist, "manifest.json")))!["api"]!
        .GetValue<string>();

    public string DatabaseName { get; init; } = MongoServer.NewDatabaseName();

    public string PackPath { get; init; } = SampleContentPack.Folder;

    public string BundlePath { get; init; } = SystemsFolder;

    public bool BundlesBringTheirCompendium { get; init; } = true;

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

        builder.ConfigureServices(services =>
        {
            if (!BundlesBringTheirCompendium)
            {
                LeaveOutBundledCompendium(services);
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
