using NodaTime;

namespace DmTool.Domain.Characters;

public sealed record CharacterCalculation(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    IReadOnlyDictionary<string, string> Rolls);
