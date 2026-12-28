using DmTool.Domain.Articles;
using DmTool.Domain.Characters;

namespace DmTool.Domain.Sessions;

public sealed record LootMark
{
    public const int MaxNumber = Encounters.Combatant.MaxLoot * 2;
    public const int MaxRolls = 10;
    public const int MaxRoll = 1_000_000_000;

    public LootMark(
        FighterId fighterId,
        LootItem item,
        int number,
        IReadOnlyList<int> rolls,
        bool isHandedOut,
        CharacterId? characterId)
    {
        if (number is < 1 or > MaxNumber)
        {
            throw new DomainException($"The number of a loot item of a fighter is 1 to {MaxNumber}.");
        }

        if (rolls.Count > MaxRolls || rolls.Any(roll => roll is < -MaxRoll or > MaxRoll))
        {
            throw new DomainException($"A loot item has at most {MaxRolls} rolls, each -{MaxRoll} to {MaxRoll}.");
        }

        if (characterId is not null && !isHandedOut)
        {
            throw new DomainException("Only a handed out loot item names the character who got it.");
        }

        FighterId = fighterId;
        Item = item;
        Number = number;
        Rolls = [.. rolls];
        IsHandedOut = isHandedOut;
        CharacterId = characterId;
    }

    public FighterId FighterId { get; }

    public LootItem Item { get; private init; }

    public int Number { get; }

    public IReadOnlyList<int> Rolls { get; }

    public bool IsHandedOut { get; }

    public CharacterId? CharacterId { get; }

    internal bool IsEmpty => Rolls.Count == 0 && !IsHandedOut;

    internal (FighterId, LootItem, int) Key => (FighterId, Item, Number);

    internal LootMark WithItem(LootItem item) => item == Item ? this : this with { Item = item };
}
