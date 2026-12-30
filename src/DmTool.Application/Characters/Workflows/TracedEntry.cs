using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal sealed record TracedEntry(
    string Id,
    JsonElement? Entry,
    int Level,
    List<EntryOrigin> Sources,
    IReadOnlyList<(string Key, JsonElement Choice)> Choices);
