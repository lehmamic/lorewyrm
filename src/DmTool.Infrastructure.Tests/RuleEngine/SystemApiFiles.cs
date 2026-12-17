using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;

namespace DmTool.Infrastructure.Tests.RuleEngine;

internal static class SystemApiFiles
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "system-api");

    public static readonly RulePlugin Dnd2024 = Plugin("plugins/dnd-2024");

    public static readonly RulePlugin V2Demo = Plugin("plugins/v2-demo");

    public static readonly IRuleEntrySource Entries = new DictionaryRuleEntrySource(
        JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(Read("fixtures/entries.json"))!);

    public static RulePlugin Hostile(string name) =>
        new($"hostile-{name}", "0.0.0", "1.0", Read($"fixtures/hostile/{name}.js"));

    public static RulePlugin ById(string id) => id switch
    {
        "dnd-2024" => Dnd2024,
        "v2-demo" => V2Demo,
        _ => throw new ArgumentOutOfRangeException(nameof(id), id, "Unknown plugin."),
    };

    public static string ReadHost(string name) =>
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "packages", "system-api", "host", name));

    public static string Read(string relativePath) => File.ReadAllText(Path.Combine(Root, relativePath));

    private static RulePlugin Plugin(string folder)
    {
        using var manifest = JsonDocument.Parse(Read($"{folder}/manifest.json"));
        var root = manifest.RootElement;
        return new RulePlugin(
            root.GetProperty("id").GetString()!,
            root.GetProperty("version").GetString()!,
            root.GetProperty("api").GetString()!,
            Read($"{folder}/system.js"));
    }
}
