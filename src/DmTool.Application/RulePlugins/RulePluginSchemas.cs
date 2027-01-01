using System.Text.Json;
using Json.Schema;

namespace DmTool.Application.RulePlugins;

internal static class RulePluginSchemas
{
    public const string PluginManifest = "PluginManifest";
    public const string PluginPack = "PluginPack";
    public const string CharacterDraft = "CharacterDraft";
    public const string CharacterPlay = "CharacterPlay";
    public const string ChoiceSelection = "ChoiceSelection";
    public const string DerivedStats = "DerivedStats";
    public const string RollRequest = "RollRequest";
    public const string RollResult = "RollResult";
    public const string ContentPack = "ContentPack";
    public const string RollDescriptionRequest = "RollDescriptionRequest";
    public const string RollDescriptions = "RollDescriptions";
    public const string DifficultyRequest = "DifficultyRequest";
    public const string DifficultyResult = "DifficultyResult";
    public const string StepRequest = "StepRequest";
    public const string StepOptions = "StepOptions";
    public const string StepIssues = "StepIssues";
    public const string StatblockReadRequest = "StatblockReadRequest";
    public const string StatblockData = "StatblockData";
    public const string StatblockDescribeRequest = "StatblockDescribeRequest";
    public const string StatblockView = "StatblockView";
    public const string StatblockChoices = "StatblockChoices";
    public const string MigrateRequest = "MigrateRequest";
    public const string MigrateStatblockRequest = "MigrateStatblockRequest";
    public const string Grant = "Grant";
    public const string Choice = "Choice";
    public const string GoldenCases = "GoldenCases";
    public const string OptionDescriptionRequest = "OptionDescriptionRequest";
    public const string OptionDescriptions = "OptionDescriptions";
    public const string HazardRequest = "HazardRequest";
    public const string HazardAnswer = "HazardAnswer";
    public const string AdditionTermsRequest = "AdditionTermsRequest";
    public const string AdditionTerms = "AdditionTerms";

    private const string ResourceName = "DmTool.Application.RulePlugins.system-api.schema.json";
    private const int MaxErrors = 20;

    private static readonly Lazy<(BuildOptions Options, Uri Id)> Root = new(LoadRoot);
    private static readonly Dictionary<string, JsonSchema> Definitions = [];
    private static readonly Lock Gate = new();

    public static Uri Id => Root.Value.Id;

    public static IReadOnlyList<string> Errors(string definition, JsonElement instance)
    {
        var results = Definition(definition).Evaluate(instance, new EvaluationOptions { OutputFormat = OutputFormat.List });
        if (results.IsValid)
        {
            return [];
        }

        string[] errors =
        [
            .. ChoiceChanges.Conflicts(instance),
            .. (results.Details ?? [])
                .Where(detail => detail.Errors is { Count: > 0 })
                .SelectMany(detail => detail.Errors!.Values.Select(message => $"{Location(detail)}: {message}"))
                .Distinct(StringComparer.Ordinal)
                .Take(MaxErrors),
        ];

        return errors.Length > 0 ? errors : [$"/: the document does not match {definition}"];
    }

    public static IReadOnlySet<string> FixedPropertyLocations(string definition, JsonElement instance)
    {
        var results = Definition(definition).Evaluate(
            instance, new EvaluationOptions { OutputFormat = OutputFormat.List, PreserveDroppedAnnotations = true });

        return (results.Details ?? [])
            .SelectMany(detail => NamesIn(detail.Annotations)
                .Select(name => PropertyLocation(detail.InstanceLocation.ToString(), name)))
            .ToHashSet(StringComparer.Ordinal);
    }

    public static string PropertyLocation(string parent, string name) =>
        $"{parent}/{name.Replace("~", "~0", StringComparison.Ordinal).Replace("/", "~1", StringComparison.Ordinal)}";

    private static IEnumerable<string> NamesIn(IReadOnlyDictionary<string, JsonElement>? annotations) =>
        annotations is not null && annotations.TryGetValue("properties", out var names)
            ? names.EnumerateArray().Select(name => name.GetString()!)
            : [];

    private static string Location(EvaluationResults detail)
    {
        var location = detail.InstanceLocation.ToString();
        return string.IsNullOrEmpty(location) ? "/" : location;
    }

    private static JsonSchema Definition(string name)
    {
        lock (Gate)
        {
            if (Definitions.TryGetValue(name, out var schema))
            {
                return schema;
            }

            var (options, id) = Root.Value;
            var reference = JsonSerializer.Serialize(new Dictionary<string, string>
            {
                ["$schema"] = "https://json-schema.org/draft/2020-12/schema",
                ["$ref"] = $"{id}#/$defs/{name}",
            });
            schema = JsonSchema.FromText(reference, options, new Uri($"urn:dmtool:rule-plugin-schema:{name}"));
            Definitions[name] = schema;
            return schema;
        }
    }

    private static (BuildOptions Options, Uri Id) LoadRoot()
    {
        using var stream = typeof(RulePluginSchemas).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"The schema {ResourceName} is not embedded.");
        using var reader = new StreamReader(stream);
        var text = reader.ReadToEnd();
        using var document = JsonDocument.Parse(text);
        var id = new Uri(document.RootElement.GetProperty("$id").GetString()!);

        var options = new BuildOptions { SchemaRegistry = new SchemaRegistry() };
        JsonSchema.FromText(text, options, id);
        return (options, id);
    }
}
