using DmTool.Application.Sessions;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionFight")]
public sealed record SessionFightModel(
    [property: ID("Encounter")] EncounterId EncounterId,
    [property: GraphQLDescription("0 while the fight is prepared.")] int Round,
    [property: ID("Fighter")] FighterId? ActiveFighterId,
    [property: GraphQLDescription("The order decides between equal initiatives.")] IReadOnlyList<FighterModel> Fighters,
    Instant? EndedAt,
    IReadOnlyList<LootMarkModel> LootMarks,
    [property: GraphQLDescription("Who was removed from the fight. Their marks of loot stay.")]
    IReadOnlyList<FighterModel> RemovedFighters)
{
    public static SessionFightModel From(SessionFightResponse fight) =>
        new(
            Domain.Encounters.EncounterId.From(fight.EncounterId),
            fight.Round,
            fight.ActiveFighterId is { } active ? FighterId.From(active) : null,
            [.. fight.Fighters.Select(FighterModel.From)],
            fight.EndedAt,
            [.. fight.LootMarks.Select(LootMarkModel.From)],
            [.. fight.RemovedFighters.Select(FighterModel.From)]);
}
