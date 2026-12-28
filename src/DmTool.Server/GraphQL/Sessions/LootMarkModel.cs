using DmTool.Application.Sessions;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("LootMark")]
[GraphQLDescription("What happened to one loot item of one fighter in this fight.")]
public sealed record LootMarkModel(
    [property: ID("Fighter")] FighterId FighterId,
    string? EntryId,
    string? Text,
    [property: GraphQLDescription("Which of the equal items of this fighter, counted from 1.")] int Number,
    [property: GraphQLDescription("One result per dice expression of the text.")] IReadOnlyList<int> Rolls,
    bool IsHandedOut,
    [property: ID("Character"), GraphQLDescription("Who got it, if it went to a character.")] CharacterId? CharacterId)
{
    public static LootMarkModel From(LootMarkResponse mark) =>
        new(
            Domain.Sessions.FighterId.From(mark.FighterId),
            mark.EntryId,
            mark.Text,
            mark.Number,
            mark.Rolls,
            mark.IsHandedOut,
            mark.CharacterId is { } characterId ? Domain.Characters.CharacterId.From(characterId) : null);
}
