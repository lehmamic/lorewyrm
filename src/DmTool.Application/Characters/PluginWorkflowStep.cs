using System.Text.Json;
using DmTool.Application.Compendium;

namespace DmTool.Application.Characters;

internal sealed record PluginWorkflowStep(string Id, JsonElement? When)
{
    public bool AppliesTo(JsonElement character) =>
        When is not { } when || PrerequisiteJson.Parse(when).IsSatisfiedBy(CharacterFactsReader.Read(character));
}
