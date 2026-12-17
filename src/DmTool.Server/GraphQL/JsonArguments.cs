using System.Text.Json;
using DmTool.Domain;

namespace DmTool.Server.GraphQL;

internal static class JsonArguments
{
    public static JsonElement Parse(string json, string name)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            return document.RootElement.Clone();
        }
        catch (JsonException exception)
        {
            throw new DomainException($"The {name} is no valid JSON ({exception.Message}).");
        }
    }
}
