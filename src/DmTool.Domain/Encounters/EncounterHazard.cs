using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;

namespace DmTool.Domain.Encounters;

// A compendium entry without a stat block, such as a trap or a siege weapon.
public sealed record EncounterHazard
{
    public const int NameMaxLength = 200;
    public const int NoteMaxLength = 2_000;
    public const int MaxQuantity = 50;
    public const int MaxLevel = 1_000;

    public EncounterHazard(
        HazardId id, string name, CompendiumEntryId entryId, int quantity, string? note, int? initiative, int? level)
    {
        if (quantity is < 1 or > MaxQuantity)
        {
            throw new DomainException($"The quantity of a hazard is 1 to {MaxQuantity}.");
        }

        if (initiative is < -Fighter.MaxInitiative or > Fighter.MaxInitiative)
        {
            throw new DomainException($"The initiative is -{Fighter.MaxInitiative} to {Fighter.MaxInitiative}.");
        }

        if (level is < 0 or > MaxLevel)
        {
            throw new DomainException($"The level of a hazard is 0 to {MaxLevel}.");
        }

        Id = id;
        Name = Text.Required(name, NameMaxLength, "name of a hazard");
        EntryId = entryId;
        Quantity = quantity;
        Note = Text.Optional(note, NoteMaxLength, "note of a hazard");
        Initiative = initiative;
        Level = level;
    }

    public HazardId Id { get; }

    public string Name { get; }

    public CompendiumEntryId EntryId { get; }

    public int Quantity { get; }

    public string? Note { get; }

    // Null is not in the initiative.
    public int? Initiative { get; }

    // What the game master chose, null leaves it to the rule system.
    public int? Level { get; }

    internal EncounterHazard WithEntryReferences(EntryReferenceMap map)
    {
        var path = $"hazards.{Id.Value:N}";
        var name = map($"{path}.name", EntryReferenceForm.Markdown, Name, NameMaxLength);
        var entryId = map.Entry($"{path}.entry", EntryId);
        var note = Note is null ? null : map($"{path}.note", EntryReferenceForm.Markdown, Note, NoteMaxLength);

        return name == Name && entryId == EntryId && note == Note
            ? this
            : new EncounterHazard(Id, name, entryId, Quantity, note, Initiative, Level);
    }
}
