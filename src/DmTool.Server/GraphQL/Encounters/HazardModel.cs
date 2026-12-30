using DmTool.Application.Encounters;
using DmTool.Domain.Encounters;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("Hazard")]
[GraphQLDescription("A compendium entry without a stat block in an encounter, such as a trap or a siege weapon.")]
public sealed record HazardModel(
    [property: ID("Hazard")] HazardId Id,
    string Name,
    string EntryId,
    int Quantity,
    string? Note,
    [property: GraphQLDescription("The fixed initiative, null while it is not in the initiative.")] int? Initiative,
    [property: GraphQLDescription("The level the game master chose, null leaves it to the rule system.")] int? Level)
{
    public static HazardModel From(HazardResponse hazard) =>
        new(
            HazardId.From(hazard.Id),
            hazard.Name,
            hazard.EntryId,
            hazard.Quantity,
            hazard.Note,
            hazard.Initiative,
            hazard.Level);
}
