using System.Collections.Concurrent;
using System.Net;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.IntegrationTests.Packages;
using DmTool.Testing;

[assembly: AssemblyFixture(typeof(SharedApi))]

namespace DmTool.IntegrationTests.Api;

public sealed class SharedApi : ApiFactory
{
    private static readonly string FixturePlugins =
        Path.Combine(Repository.Root, "src", "packages", "plugin-api", "fixtures", "plugins");

    private readonly ConcurrentDictionary<string, Lazy<Task>> _installs = new(StringComparer.Ordinal);

    public override async ValueTask InitializeAsync()
    {
        await base.InitializeAsync();

        // The test classes run in parallel, so the server starts before the first of them
        StartServer();
    }

    public Task InstallFixturePluginAsync(string name) =>
        _installs.GetOrAdd(name, plugin => new Lazy<Task>(() => InstallAsync(plugin))).Value;

    private async Task InstallAsync(string name)
    {
        var dist = Path.Combine(FixturePlugins, name, "dist");
        var files = new List<(string, byte[])>();
        foreach (var file in (string[])["manifest.json", "system.js", "pack.json"])
        {
            files.Add((file, await File.ReadAllBytesAsync(Path.Combine(dist, file))));
        }

        using var administrator = this.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of([.. files]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }
}
