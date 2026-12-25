using System.Text.Json.Nodes;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

internal static class CharacterAdditions
{
    public const string Property = "additions";

    public static string AddTo(string state, IReadOnlyList<CharacterAddition> additions)
    {
        if (additions.Count == 0)
        {
            return state;
        }

        var character = JsonNode.Parse(state)!.AsObject();
        character[Property] = new JsonArray([.. additions.Select(Entry)]);
        return character.ToJsonString();
    }

    private static JsonNode Entry(CharacterAddition addition)
    {
        var entry = new JsonObject { ["id"] = addition.EntryId.Value };
        if (addition.Role is { } role)
        {
            entry["as"] = role;
        }

        return entry;
    }
}
