using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed record SessionFight(
    EncounterId EncounterId,
    int Round,
    FighterId? ActiveFighterId,
    IReadOnlyList<Fighter> Fighters,
    Instant? EndedAt)
{
    public const int MaxFighters = 200;
    public const int MaxRounds = 1_000;

    public bool IsEnded => EndedAt is not null;

    internal SessionFight WithEntryReferences(EntryReferenceMap map)
    {
        var path = $"fights.{EncounterId.Value:N}";
        var groupKeys = MapGroupKeys(map, path);

        return this with
        {
            Fighters =
            [
                .. Fighters.Select(fighter => fighter.WithEntryReferences(map, $"{path}.{fighter.Id.Value:N}") with
                {
                    GroupKey = groupKeys[fighter.Id],
                }),
            ],
        };
    }

    private Dictionary<FighterId, string> MapGroupKeys(EntryReferenceMap map, string path)
    {
        var taken = Fighters.Select(fighter => fighter.GroupKey).ToHashSet(StringComparer.Ordinal);
        var claimed = new Dictionary<string, string>(StringComparer.Ordinal);
        var keys = new Dictionary<FighterId, string>();

        foreach (var fighter in Fighters)
        {
            var mapped = fighter.MapGroupKey(map, $"{path}.{fighter.Id.Value:N}.group");
            var isFree = claimed.TryGetValue(mapped, out var by) ? by == fighter.GroupKey : !taken.Contains(mapped);
            if (mapped != fighter.GroupKey && isFree)
            {
                claimed[mapped] = fighter.GroupKey;
                keys[fighter.Id] = mapped;
            }
            else
            {
                keys[fighter.Id] = fighter.GroupKey;
            }
        }

        return keys;
    }

    internal static SessionFight Prepare(EncounterId encounterId, IReadOnlyList<Contender> contenders) =>
        new SessionFight(encounterId, 0, null, [], null).Join(contenders);

    internal SessionFight Join(IReadOnlyList<Contender> contenders)
    {
        var fighters = Fighters.ToList();

        foreach (var contender in contenders)
        {
            var known = fighters.Count(fighter => IsSame(fighter, contender));
            var groupKey = contender.FindGroupKeyAmong(fighters.Select(fighter => fighter.GroupKey).ToHashSet());
            var group = fighters.Where(fighter => fighter.GroupKey == groupKey).ToList();
            var number = group.Select(fighter => fighter.Number).DefaultIfEmpty(0).Max();
            var initiative = group.Select(fighter => fighter.Initiative).FirstOrDefault();

            for (var missing = contender.Quantity - known; missing > 0; missing--)
            {
                EnsureRoom(fighters.Count + 1);
                fighters.Add(Fighter.Of(contender, groupKey, ++number, initiative));
            }
        }

        return this with { Fighters = fighters };
    }

    internal SessionFight With(int round, FighterId? activeFighterId, IReadOnlyList<FighterState> states)
    {
        if (IsEnded)
        {
            throw new DomainException("This fight has ended.");
        }

        if (round is < 0 or > MaxRounds)
        {
            throw new DomainException($"The round is 0 to {MaxRounds}.");
        }

        var known = Fighters.ToDictionary(fighter => fighter.Id);
        if (states.DistinctBy(state => state.FighterId).Count() != states.Count
            || states.Any(state => !known.ContainsKey(state.FighterId)))
        {
            throw new DomainException("Every fighter belongs to this fight and is listed once.");
        }

        var listed = states.Select(state => state.FighterId).ToHashSet();
        Fighter[] fighters =
        [
            .. states.Select(state => known[state.FighterId].With(state)),
            .. Fighters.Where(fighter => !listed.Contains(fighter.Id)),
        ];

        if (fighters.GroupBy(fighter => fighter.GroupKey).Any(group => group.DistinctBy(fighter => fighter.Initiative).Count() > 1))
        {
            throw new DomainException("Equal monsters share one initiative.");
        }

        EnsureTurn(round, activeFighterId, fighters);

        return this with { Round = round, ActiveFighterId = activeFighterId, Fighters = fighters };
    }

    internal SessionFight End(Instant now) => IsEnded ? this : this with { EndedAt = now };

    internal SessionFight Reopen() => this with { EndedAt = null };

    private static bool IsSame(Fighter fighter, Contender contender) =>
        (contender.CombatantId is not null && fighter.CombatantId == contender.CombatantId)
        || (contender.CharacterId is not null && fighter.CharacterId == contender.CharacterId);

    private static void EnsureTurn(int round, FighterId? activeFighterId, Fighter[] fighters)
    {
        if (round == 0 && activeFighterId is not null)
        {
            throw new DomainException("Nobody acts before the first round.");
        }

        var acting = fighters.Where(fighter => !fighter.IsOut).ToList();
        if (round > 0 && acting.Count > 0 && acting.TrueForAll(fighter => fighter.Id != activeFighterId))
        {
            throw new DomainException("Somebody who takes part in the fight has the turn.");
        }

        if (acting.Count == 0 && activeFighterId is not null)
        {
            throw new DomainException("Nobody is left in this fight.");
        }
    }

    private static void EnsureRoom(int count)
    {
        if (count > MaxFighters)
        {
            throw new DomainException($"A fight has at most {MaxFighters} fighters.");
        }
    }
}
