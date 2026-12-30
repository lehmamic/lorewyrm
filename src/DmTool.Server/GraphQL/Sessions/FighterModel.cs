using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("Fighter")]
public sealed record FighterModel(
    [property: ID("Fighter")] FighterId FighterId,
    [property: ID("Combatant")] CombatantId? CombatantId,
    [property: ID("Character"), GraphQLDescription("The character sheet that keeps hit points and conditions.")]
    CharacterId? CharacterId,
    string Name,
    int Number,
    FighterSide Side,
    [property: GraphQLDescription("Fighters with the same key share one initiative.")] string GroupKey,
    int? Initiative,
    int? InitiativeBonus,
    [property: GraphQLDescription("What a character rolls for initiative, modifier included, such as 2d20kl1+3. Rolled instead of dice and bonus.")]
    string? InitiativeDice,
    int? MaximumHitPoints,
    int Damage,
    int TemporaryHitPoints,
    IReadOnlyList<FighterConditionModel> Conditions,
    bool IsOut,
    [property: GraphQLDescription("The compendium entry the fighter comes from.")] string? EntryId,
    [property: ID("Statblock")] StatblockId? StatblockId,
    [property: ID("Article")] ArticleId? NpcId,
    [property: GraphQLDescription("What the stat block of an NPC without a character sheet says, whatever maximum the game master has set. Null for every other fighter.")]
    int? StatblockMaximumHitPoints,
    [property: ID("Hazard"), GraphQLDescription(
        "The hazard of the encounter, null for every other fighter. Without an initiative it is not in the turn order.")]
    HazardId? HazardId)
{
    public static FighterModel From(FighterResponse fighter) =>
        new(
            Domain.Sessions.FighterId.From(fighter.Id),
            fighter.CombatantId is { } combatantId ? Domain.Encounters.CombatantId.From(combatantId) : null,
            fighter.CharacterId is { } characterId ? Domain.Characters.CharacterId.From(characterId) : null,
            fighter.Name,
            fighter.Number,
            fighter.Side,
            fighter.GroupKey,
            fighter.Initiative,
            fighter.InitiativeBonus,
            fighter.InitiativeDice,
            fighter.MaximumHitPoints,
            fighter.Damage,
            fighter.TemporaryHitPoints,
            [.. fighter.Conditions.Select(condition => new FighterConditionModel(condition.EntryId, condition.Level))],
            fighter.IsOut,
            fighter.EntryId,
            fighter.StatblockId is { } statblockId ? Domain.Statblocks.StatblockId.From(statblockId) : null,
            fighter.NpcId is { } npcId ? ArticleId.From(npcId) : null,
            fighter.StatblockMaximumHitPoints,
            fighter.HazardId is { } hazardId ? Domain.Encounters.HazardId.From(hazardId) : null);
}
