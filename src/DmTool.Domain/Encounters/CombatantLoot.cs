using DmTool.Domain.Articles;

namespace DmTool.Domain.Encounters;

public sealed record CombatantLoot
{
    public CombatantLoot(LootItem item, int? carriers = null)
    {
        if (carriers is < 1 or > Combatant.MaxQuantity)
        {
            throw new DomainException($"A loot item is carried by 1 to {Combatant.MaxQuantity} of a combatant, or by each of them.");
        }

        Item = item;
        Carriers = carriers;
    }

    public LootItem Item { get; }

    // Null is each of the row. It may exceed the quantity, so that lowering and raising the quantity does not lose it.
    public int? Carriers { get; }
}
