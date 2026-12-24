using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.Logging;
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
    public async Task ReadsTheCompendiumPacksOfABundle()
    {
        Write("alpha", ("manifest.json", "{}"), ("system.js", "definePlugin({});"));
        Write(Path.Combine("alpha", "compendium", "alpha-srd"), ("pack.json", "{\"entries\":[2]}"));
        Write(Path.Combine("alpha", "compendium", "alpha-srd", "images"), ("toad.webp", "toad"));
        Write(Path.Combine("alpha", "compendium", "without-pack"), ("notes.txt", "notes"));
        Write("beta", ("manifest.json", "{}"), ("system.js", "definePlugin({});"));

        var bundles = await Reader(_root).ListAsync(Token);

        var pack = Assert.Single(bundles[0].Compendium);
        Assert.Equal(("alpha-srd", "{\"entries\":[2]}"), (pack.Name, pack.Pack));
        Assert.Equal("toad"u8.ToArray(), Assert.Single(pack.Images, image => image.Key == "toad.webp").Value);
        Assert.Empty(bundles[1].Compendium);
    }

    [Fact]
    public async Task ReadsABuiltPluginFromItsDistFolder()
    {
        Write("alpha", ("manifest.json", "source manifest"), ("pack.json", "{\"entries\":[1]}"));
        Write(Path.Combine("alpha", "dist"), ("manifest.json", "{}"), ("system.js", "definePlugin({});"), ("pack.json", "{\"entries\":[2]}"));
        Write(Path.Combine("alpha", "dist", "compendium", "alpha-srd"), ("pack.json", "{\"entries\":[3]}"));

        var bundle = Assert.Single(await Reader(_root).ListAsync(Token));

        Assert.Equal(("alpha", "{}", "{\"entries\":[2]}"), (bundle.Name, bundle.Manifest, bundle.Pack));
        Assert.Equal("alpha-srd", Assert.Single(bundle.Compendium).Name);
    }

    [Fact]
    public async Task AMissingFolderHoldsNoBundlesAndIsNoWarning()
    {
        using var log = new RecordingLoggerProvider();
        using var loggers = LoggerFactory.Create(logging => logging.AddProvider(log));
        var reader = new BundledRulePluginReader(
            new RulePluginOptions { BundlePath = Path.Combine(_root, "missing") },
            loggers.CreateLogger<BundledRulePluginReader>());

        Assert.Empty(await reader.ListAsync(Token));
        Assert.DoesNotContain(log.Entries, entry => entry.Level >= LogLevel.Warning);
    }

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
