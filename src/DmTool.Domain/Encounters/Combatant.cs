using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;

namespace DmTool.Domain.Encounters;

public sealed record Combatant
{
    public const int NameMaxLength = 200;
    public const int MaxQuantity = 50;
    public const int MaxLoot = 100;

    public Combatant(
        CombatantId id,
        string name,
        CombatantSource source,
        CombatantSide side,
        int quantity,
        IReadOnlyList<CombatantLoot> loot)
    {
        if (!Enum.IsDefined(side))
        {
            throw new DomainException("The side of a combatant is not known.");
        }

        if (quantity is < 1 or > MaxQuantity)
        {
            throw new DomainException($"The quantity of a combatant is 1 to {MaxQuantity}.");
        }

        if (source.NpcId is not null && quantity != 1)
        {
            throw new DomainException("An NPC takes part only once.");
        }

        if (loot.Count > MaxLoot)
        {
            throw new DomainException($"A combatant must not have more than {MaxLoot} loot items.");
        }

        Id = id;
        Name = Text.Required(name, NameMaxLength, "name of a combatant");
        Source = source;
        Side = side;
        Quantity = quantity;
        Loot = [.. loot];
    }

    public CombatantId Id { get; }

    public string Name { get; }

    public CombatantSource Source { get; }

    public CombatantSide Side { get; }

    public int Quantity { get; }

    public IReadOnlyList<CombatantLoot> Loot { get; }

    public Combatant WithQuantity(int quantity) => new(Id, Name, Source, Side, quantity, Loot);

    public Combatant WithChangedLoot(
        IReadOnlyList<CombatantLoot> remove,
        IReadOnlyList<CombatantLoot> add,
        Func<CompendiumEntryId, CompendiumEntryId> currentId) =>
        new(Id, Name, Source, Side, Quantity, LootChange.Apply(
            Loot, remove.Select(loot => (loot.Item, loot.Carriers)), loot => (loot.Item.Renamed(currentId), loot.Carriers), add));

    internal Combatant WithEntryReferences(EntryReferenceMap map)
    {
        var path = $"combatants.{Id.Value:N}";
        var source = Source.EntryId is { } entryId
                     && map.Entry($"{path}.source", entryId) is var mapped && mapped != entryId
            ? CombatantSource.OfEntry(mapped)
            : Source;
        var loot = MapLoot(map, $"{path}.loot");

        return source == Source && ReferenceEquals(loot, Loot) ? this : new Combatant(Id, Name, source, Side, Quantity, loot);
    }

    private IReadOnlyList<CombatantLoot> MapLoot(EntryReferenceMap map, string path)
    {
        LootItem[] items = [.. Loot.Select(loot => loot.Item)];
        var mapped = map.Loot(path, items);

        return ReferenceEquals(mapped, items)
            ? Loot
            : [.. Loot.Select((loot, index) => new CombatantLoot(mapped[index], loot.Carriers))];
    }
}
