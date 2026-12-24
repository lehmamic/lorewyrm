using DmTool.IntegrationTests.Api;

namespace DmTool.IntegrationTests.Compendium;

public sealed class SamplePacksFixture : IAsyncLifetime
{
    public ApiFactory Api { get; } = new() { BundlesBringTheirCompendium = false };

    public ValueTask InitializeAsync() => Api.InitializeAsync();

    public ValueTask DisposeAsync() => Api.DisposeAsync();
}
