using DmTool.Infrastructure;
using DmTool.IntegrationTests.Persistence;
using DmTool.Testing;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using MongoDB.Driver;

namespace DmTool.IntegrationTests.Api;

public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _databaseName = MongoServer.NewDatabaseName();
    private string _serverConnectionString = string.Empty;

    public string PackPath { get; init; } = SampleContentPack.Folder;

    public string? BundlePath { get; init; }

    public IMongoDatabase Database => new MongoClient(ConnectionString).GetDatabase(_databaseName);

    private string ConnectionString =>
        new MongoUrlBuilder(_serverConnectionString)
        {
            DatabaseName = _databaseName,
            AuthenticationSource = "admin",
        }.ToMongoUrl().Url;

    public async ValueTask InitializeAsync() => _serverConnectionString = await MongoServer.StartAsync();

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await MongoServer.DropAsync(_databaseName);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting($"ConnectionStrings:{InfrastructureServiceCollectionExtensions.DatabaseConnectionName}", ConnectionString);
        builder.UseSetting("Authentication:Keycloak:Authority", "https://auth.example.com/realms/test");
        builder.UseSetting("Authentication:Keycloak:WebClientSecret", "test-secret");
        builder.UseSetting("Compendium:PackPath", PackPath);
        if (BundlePath is not null)
        {
            builder.UseSetting("RulePlugins:BundlePath", BundlePath);
        }

        builder.ConfigureServices(services =>
        {
            services.AddAuthentication()
                .AddScheme<AuthenticationSchemeOptions, TestAuthenticationHandler>(TestAuthenticationHandler.SchemeName, null);
            services.PostConfigure<AuthenticationOptions>(options =>
            {
                options.DefaultScheme = TestAuthenticationHandler.SchemeName;
                options.DefaultChallengeScheme = TestAuthenticationHandler.SchemeName;
            });
        });
    }
}
