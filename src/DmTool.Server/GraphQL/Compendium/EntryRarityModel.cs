using DmTool.Application.Compendium;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("EntryRarity")]
public sealed record EntryRarityModel(
    [property: GraphQLDescription("From 1, the most common, to 6, the rarest.")] int Level, string Name)
{
    public static EntryRarityModel From(EntryRarityResponse rarity) => new(rarity.Level, rarity.Name);
}
