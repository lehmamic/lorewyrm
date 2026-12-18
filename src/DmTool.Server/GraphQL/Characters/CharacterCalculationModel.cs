using DmTool.Application.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterCalculation")]
[GraphQLDescription("The values of a character as the server calculated them last.")]
public sealed record CharacterCalculationModel(
    string PluginVersion,
    Instant CalculatedAt,
    [property: GraphQLDescription("JSON, DerivedStats of the plugin API.")] string Stats,
    [property: GraphQLIgnore] IReadOnlyDictionary<string, string> RollsByLanguage)
{
    public static CharacterCalculationModel From(CharacterCalculationResponse calculation) =>
        new(calculation.PluginVersion, calculation.CalculatedAt, calculation.Stats, calculation.Rolls);

    [GraphQLDescription("JSON, RollDescriptions of the plugin API.")]
    public string GetRolls(string locale) =>
        RollsByLanguage.GetValueOrDefault(locale)
        ?? RollsByLanguage.GetValueOrDefault(LocalizedText.Fallback)
        ?? "[]";
}
