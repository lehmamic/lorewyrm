using System.Text.Json;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters;

internal sealed record PluginWorkflow(
    string Id, string? Kind, IReadOnlyList<PluginWorkflowStep> Steps, JsonElement? When, JsonElement? Label, string? LevelChoice)
{
    public const string Create = "create";
    public const string Advance = "advance";

    // The app's own step; step ids of plugins are slugs, so the dot cannot collide.
    public const string NameStepId = "app.name";

    public string EntryStepId => Kind == Create ? NameStepId : Steps[0].Id;

    public static PluginWorkflow Find(string pack, string workflowId) =>
        FindOrDefault(pack, workflowId)
        ?? throw new ReferenceNotFoundException($"The rule plugin has no workflow '{workflowId}'.");

    public static PluginWorkflow? FindOrDefault(string pack, string workflowId)
    {
        using var document = JsonDocument.Parse(pack);

        return document.RootElement.TryGetProperty("workflows", out var workflows)
               && workflows.EnumerateArray().FirstOrDefault(workflow => IdOf(workflow) == workflowId) is
                   { ValueKind: JsonValueKind.Object } found
            ? Read(found)
            : null;
    }

    public static PluginWorkflow FindCreate(string pack)
    {
        using var document = JsonDocument.Parse(pack);

        return document.RootElement.TryGetProperty("workflows", out var workflows)
               && workflows.EnumerateArray().FirstOrDefault(workflow => KindOf(workflow) == Create) is
                   { ValueKind: JsonValueKind.Object } found
            ? Read(found)
            : throw new InvalidInputException("The rule plugin has no workflow that creates a character.");
    }

    public static IReadOnlyList<PluginWorkflow> AllOf(string pack)
    {
        using var document = JsonDocument.Parse(pack);

        return document.RootElement.TryGetProperty("workflows", out var workflows)
            ? [.. workflows.EnumerateArray().Select(Read)]
            : [];
    }

    public bool IsAvailableTo(JsonElement character) =>
        When is not { } when || PrerequisiteJson.Parse(when).IsSatisfiedBy(CharacterFactsReader.Read(character));

    public void EnsureAppliesTo(JsonElement character)
    {
        if (!IsAvailableTo(character))
        {
            throw new InvalidInputException($"The workflow '{Id}' is not available to this character.");
        }
    }

    public void EnsureHasStep(string stepId)
    {
        if (!(Kind == Create && stepId == NameStepId) && Steps.All(step => step.Id != stepId))
        {
            throw new ReferenceNotFoundException($"The workflow '{Id}' has no step '{stepId}'.");
        }
    }

    private static PluginWorkflow Read(JsonElement workflow) =>
        new(
            IdOf(workflow),
            KindOf(workflow),
            [
                .. workflow.GetProperty("steps").EnumerateArray().Select(ReadStep),
            ],
            WhenOf(workflow),
            OptionalOf(workflow, "label"),
            workflow.TryGetProperty("entryLevels", out var levels) ? levels.GetProperty("choice").GetString() : null);

    private static PluginWorkflowStep ReadStep(JsonElement step) =>
        new(
            IdOf(step),
            KindOf(step),
            WhenOf(step),
            OptionalOf(step, "choices"),
            FieldsOf(step),
            OptionalOf(step, "label"),
            OptionalOf(step, "description"),
            OptionalOf(step, "entries"),
            step.TryGetProperty("values", out var values) ? [.. values.EnumerateArray().Select(key => key.GetString()!)] : [],
            step.TryGetProperty("hideEmpty", out var hideEmpty) && hideEmpty.GetBoolean());

    private static JsonElement? WhenOf(JsonElement element) => OptionalOf(element, "when");

    private static JsonElement? OptionalOf(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) ? value.Clone() : null;

    private static PluginTextField[] FieldsOf(JsonElement step) =>
        step.TryGetProperty("fields", out var fields) ? [.. fields.EnumerateArray().Select(PluginTextField.Read)] : [];

    private static string? KindOf(JsonElement element) =>
        element.TryGetProperty("kind", out var kind) ? kind.GetString() : null;

    private static string IdOf(JsonElement element) => element.GetProperty("id").GetString()!;
}
