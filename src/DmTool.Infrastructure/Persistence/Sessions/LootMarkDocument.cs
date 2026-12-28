using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Infrastructure.Persistence.Articles;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record LootMarkDocument(
    FighterId FighterId,
    LootItemDocument Item,
    int Number,
    IReadOnlyList<int> Rolls,
    bool IsHandedOut,
    CharacterId? CharacterId)
{
    public static LootMarkDocument From(LootMark mark) =>
        new(mark.FighterId, LootItemDocument.From(mark.Item), mark.Number, mark.Rolls, mark.IsHandedOut, mark.CharacterId);

    public LootMark ToMark() => new(FighterId, Item.ToLootItem(), Number, Rolls, IsHandedOut, CharacterId);
}
