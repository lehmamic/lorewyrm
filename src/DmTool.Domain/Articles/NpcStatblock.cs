using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Articles;

public sealed record NpcStatblock
{
    public const int MaxChoices = 50;
    public const int MaxOptions = 100;
    public const int ChoiceIdMaxLength = 64;

    private NpcStatblock(
        CompendiumEntryId? entryId, StatblockId? statblockId, CharacterId? characterId, IReadOnlyList<NpcStatblockPick> choices)
    {
        EntryId = entryId;
        StatblockId = statblockId;
        CharacterId = characterId;
        Choices = choices;
    }

    public CompendiumEntryId? EntryId { get; }

    public StatblockId? StatblockId { get; }

    public CharacterId? CharacterId { get; }

    public IReadOnlyList<NpcStatblockPick> Choices { get; }

    public static NpcStatblock OfEntry(CompendiumEntryId id, IReadOnlyList<NpcStatblockPick>? choices = null) =>
        new(id, null, null, Require(choices ?? []));

    public static NpcStatblock OfStatblock(StatblockId id) => new(null, id, null, []);

    public static NpcStatblock OfCharacter(CharacterId id) => new(null, null, id, []);

    public bool IsSameSource(NpcStatblock? other) =>
        other is not null
        && EntryId == other.EntryId
        && StatblockId == other.StatblockId
        && CharacterId == other.CharacterId;

    public bool Equals(NpcStatblock? other) => IsSameSource(other) && Choices.SequenceEqual(other!.Choices);

    public override int GetHashCode() => HashCode.Combine(EntryId, StatblockId, CharacterId, Choices.Count);

    private static IReadOnlyList<NpcStatblockPick> Require(IReadOnlyList<NpcStatblockPick> choices)
    {
        if (choices.Count > MaxChoices || choices.DistinctBy(pick => pick.Choice).Count() != choices.Count)
        {
            throw new DomainException($"A stat block has at most {MaxChoices} choices, each of them once.");
        }

        if (choices.Any(pick => pick.Options.Count > MaxOptions || pick.Options.Distinct().Count() != pick.Options.Count))
        {
            throw new DomainException($"A choice has at most {MaxOptions} picked options, each of them once.");
        }

        if (choices.SelectMany(pick => pick.Options.Prepend(pick.Choice))
            .Any(id => string.IsNullOrEmpty(id) || id.Length > ChoiceIdMaxLength))
        {
            throw new DomainException($"The id of a choice or an option has 1 to {ChoiceIdMaxLength} characters.");
        }

        return choices;
    }
}
