using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterCalculationDocument(
    string PluginVersion,
    Instant CalculatedAt,
    string Stats,
    Dictionary<string, string> Rolls,
    Dictionary<string, string>? ContentPacks = null)
{
    public static CharacterCalculationDocument From(CharacterCalculation calculation) =>
        new(
            calculation.PluginVersion,
            calculation.CalculatedAt,
            calculation.Stats,
            calculation.Rolls.ToDictionary(StringComparer.Ordinal),
            calculation.ContentPacks?.ToDictionary(pack => pack.Key.Value, pack => pack.Value, StringComparer.Ordinal));

    public CharacterCalculation ToCalculation() =>
        new(
            PluginVersion,
            CalculatedAt,
            Stats,
            Rolls,
            ContentPacks?.ToDictionary(pack => ContentPackId.From(pack.Key), pack => pack.Value));
}
