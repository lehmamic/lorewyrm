using System.Text.Json;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters;

internal sealed record PluginAdditionKind(string Id, string? Role, JsonElement From)
{
    public static PluginAdditionKind Find(string pack, string kindId)
    {
        using var document = JsonDocument.Parse(pack);

        return document.RootElement.TryGetProperty("additionKinds", out var kinds)
               && kinds.EnumerateArray().FirstOrDefault(kind => kind.GetProperty("id").GetString() == kindId) is
                   { ValueKind: JsonValueKind.Object } found
            ? new PluginAdditionKind(
                kindId,
                found.TryGetProperty("as", out var role) ? role.GetString() : null,
                found.GetProperty("from").Clone())
            : throw new ReferenceNotFoundException($"The rule plugin has no addition kind '{kindId}'.");
    }
}
