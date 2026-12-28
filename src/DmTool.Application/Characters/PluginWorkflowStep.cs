using System.Text.Json;
using DmTool.Application.Compendium;

namespace DmTool.Application.Characters;

internal sealed record PluginWorkflowStep(
    string Id, string? Kind, JsonElement? When, JsonElement? Choices, IReadOnlyList<PluginTextField> Fields)
{
    public const string ChoicesKind = "choices";
    public const string EquipmentKind = "equipment";

    public bool AppliesTo(JsonElement character) =>
        When is not { } when || PrerequisiteJson.Parse(when).IsSatisfiedBy(CharacterFactsReader.Read(character));
}
