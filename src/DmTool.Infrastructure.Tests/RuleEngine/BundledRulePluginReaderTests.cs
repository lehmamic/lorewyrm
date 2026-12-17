using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.Logging.Abstractions;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed class BundledRulePluginReaderTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), $"rule-plugins-{Guid.NewGuid():N}");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ReadsEveryCompleteBundle()
    {
        Write("alpha", ("manifest.json", "{\"id\":\"alpha\"}"), ("system.js", "definePlugin({});"), ("pack.json", "{\"entries\":[1]}"));
        Write("beta", ("manifest.json", "{\"id\":\"beta\"}"), ("system.js", "definePlugin({});"));
        Write("incomplete", ("manifest.json", "{}"));

        var bundles = await Reader(_root).ListAsync(Token);

        Assert.Equal(["alpha", "beta"], bundles.Select(bundle => bundle.Name));
        Assert.Equal("{\"entries\":[1]}", bundles[0].Pack);
        Assert.Equal("""{"entries":[]}""", bundles[1].Pack);
    }

    [Fact]
    public async Task ReturnsNothingWhenTheFolderIsMissing() =>
        Assert.Empty(await Reader(Path.Combine(_root, "missing")).ListAsync(Token));

    [Fact]
    public void ResolvesARelativePathAgainstTheApplicationFolder() =>
        Assert.Equal(
            Path.Combine(AppContext.BaseDirectory, "rule-plugins"),
            new RulePluginOptions().ResolvedBundlePath);

    public void Dispose()
    {
        if (Directory.Exists(_root))
        {
            Directory.Delete(_root, recursive: true);
        }
    }

    private static BundledRulePluginReader Reader(string path) =>
        new(new RulePluginOptions { BundlePath = path }, NullLogger<BundledRulePluginReader>.Instance);

    private void Write(string bundle, params (string Name, string Content)[] files)
    {
        var directory = Directory.CreateDirectory(Path.Combine(_root, bundle));
        foreach (var (name, content) in files)
        {
            File.WriteAllText(Path.Combine(directory.FullName, name), content);
        }
    }
}
