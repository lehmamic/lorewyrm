using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.RulePlugins;
using DmTool.Infrastructure.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

internal static class SystemApiFiles
{
    public const string MissingBundles = "no plugin bundles found, run npm run plugins:fetch and npm run build:systems";

    private static readonly string[] PluginRoots = ["src/systems", "src/packages/plugin-api/fixtures/plugins"];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static readonly Lazy<IReadOnlyDictionary<string, PluginBundle>> All = new(Discover);

    public static readonly string RepositoryRoot = FindRepositoryRoot();

    public static IReadOnlyDictionary<string, PluginBundle> Bundles => All.Value;

    public static PluginBundle Dnd2024 => Bundle("dnd-2024");

    public static PluginBundle V2Demo => Bundle("v2-demo");

    public static IRuleEntrySource NoEntries { get; } = new DictionaryRuleEntrySource(new Dictionary<string, JsonElement>());

    public static string ShimV2 => Read("src/packages/plugin-api/fixtures/shims/shim-v2.js");

    public static RuleEngineOptions WithTestShims(RuleEngineOptions options) =>
        new()
        {
            Timeout = options.Timeout,
            MaxStatements = options.MaxStatements,
            MemoryLimitBytes = options.MemoryLimitBytes,
            MaxRecursionDepth = options.MaxRecursionDepth,
            MaxPreparedPlugins = options.MaxPreparedPlugins,
            AdditionalShims = new Dictionary<int, string> { [2] = ShimV2 },
        };

    public static PluginBundle Bundle(string id) =>
        Bundles.TryGetValue(id, out var bundle) ? bundle : throw new InvalidOperationException($"{MissingBundles} ({id}).");

    public static string Golden(string id) =>
        PluginRoots.Select(root => Path.Combine(RepositoryRoot, root, id, "dist", "golden.json"))
            .Where(File.Exists)
            .Select(File.ReadAllText)
            .FirstOrDefault()
        ?? throw new InvalidOperationException($"{MissingBundles} ({id}).");

    public static RulePluginScript Hostile(string name) =>
        new($"hostile-{name}", "0.0.0", "1.0", Read($"src/packages/plugin-api/fixtures/hostile/{name}.js"));

    public static string Read(string relativePath) => File.ReadAllText(Path.Combine(RepositoryRoot, relativePath));

    private static Dictionary<string, PluginBundle> Discover()
    {
        var bundles = new Dictionary<string, PluginBundle>(StringComparer.Ordinal);

        foreach (var root in PluginRoots.Select(root => Path.Combine(RepositoryRoot, root)).Where(Directory.Exists))
        {
            foreach (var dist in Directory.EnumerateDirectories(root).Select(directory => Path.Combine(directory, "dist")))
            {
                if (!File.Exists(Path.Combine(dist, "manifest.json")) || !File.Exists(Path.Combine(dist, "system.js")))
                {
                    continue;
                }

                using var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(dist, "manifest.json")));
                var id = manifest.RootElement.GetProperty("id").GetString()!;
                var golden = Path.Combine(dist, "golden.json");

                bundles[id] = new PluginBundle(
                    id,
                    new RulePluginScript(
                        id,
                        manifest.RootElement.GetProperty("version").GetString()!,
                        manifest.RootElement.GetProperty("api").GetString()!,
                        File.ReadAllText(Path.Combine(dist, "system.js"))),
                    Entries(dist),
                    File.Exists(golden) ? JsonSerializer.Deserialize<GoldenCase[]>(File.ReadAllText(golden), Json)! : []);
            }
        }

        return bundles;
    }

    private static DictionaryRuleEntrySource Entries(string dist)
    {
        var compendium = Path.Combine(dist, "compendium");
        var packs = Directory.Exists(compendium)
            ? Directory.EnumerateDirectories(compendium).Select(pack => Path.Combine(pack, "pack.json"))
            : [];
        var entries = new Dictionary<string, JsonElement>(StringComparer.Ordinal);

        foreach (var pack in packs.Prepend(Path.Combine(dist, "pack.json")).Where(File.Exists))
        {
            using var document = JsonDocument.Parse(File.ReadAllText(pack));
            foreach (var entry in document.RootElement.GetProperty("entries").EnumerateArray())
            {
                entries[entry.GetProperty("id").GetString()!] = entry.Clone();
            }
        }

        return new DictionaryRuleEntrySource(entries);
    }

    private static string FindRepositoryRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "src", "DmTool.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("The repository root (with src/DmTool.slnx) is not above the test output.");
    }
}
