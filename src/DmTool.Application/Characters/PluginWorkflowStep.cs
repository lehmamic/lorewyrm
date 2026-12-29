using System.Text.Json;
using DmTool.Application.Compendium;

namespace DmTool.Application.Characters;

internal sealed record PluginWorkflowStep(
    string Id,
    string? Kind,
    JsonElement? When,
    JsonElement? Choices,
    IReadOnlyList<PluginTextField> Fields,
    JsonElement? Label,
    JsonElement? Description,
    JsonElement? Entries,
    IReadOnlyList<string> Values,
    bool HideEmpty)
{
    public const string SelectEntryKind = "select-entry";
    public const string ChoicesKind = "choices";
    public const string EquipmentKind = "equipment";
    public const string TextKind = "text";

    public bool AppliesTo(JsonElement character) =>
        When is not { } when || PrerequisiteJson.Parse(when).IsSatisfiedBy(CharacterFactsReader.Read(character));
}
