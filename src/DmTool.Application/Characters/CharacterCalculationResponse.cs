using NodaTime;

namespace DmTool.Application.Characters;

public sealed record CharacterCalculationResponse(
    string PluginVersion, Instant CalculatedAt, string Stats, IReadOnlyDictionary<string, string> Rolls, bool IsOutOfDate);
