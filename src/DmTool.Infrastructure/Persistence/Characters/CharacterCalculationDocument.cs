using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterCalculationDocument(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    Dictionary<string, string> Rolls)
{
    public static CharacterCalculationDocument From(CharacterCalculation calculation) =>
        new(
            calculation.PluginVersion,
            calculation.CalculatedAt,
            calculation.Stats,
            calculation.Rolls.ToDictionary(StringComparer.Ordinal));

    public CharacterCalculation ToCalculation() => new(PluginVersion, CalculatedAt, Stats, Rolls);
}
