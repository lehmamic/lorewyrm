using System.Text.Json.Nodes;

namespace DmTool.Application.Characters;

internal sealed record LockedChoice(string Key, JsonNode Before, bool IsRemoved);
