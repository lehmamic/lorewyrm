using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed record SessionFight(
    EncounterId EncounterId,
    int Round,
    FighterId? ActiveFighterId,
    IReadOnlyList<Fighter> Fighters,
    Instant? EndedAt,
    IReadOnlyList<Fighter> Removed,
    IReadOnlyList<LootMark> LootMarks)
{
    public const int MaxFighters = 200;
    public const int MaxRounds = 1_000;
    public const int MaxLootMarks = 5_000;

    public bool IsEnded => EndedAt is not null;

    public IEnumerable<Fighter> Known => Fighters.Concat(Removed);

    public IReadOnlyList<ArticleId> LiveNpcIds => [.. Known.Select(fighter => fighter.LiveNpcId).OfType<ArticleId>().Distinct()];

    internal SessionFight WithEntryReferences(EntryReferenceMap map)
    {
        var path = $"fights.{EncounterId.Value:N}";
        var groupKeys = MapGroupKeys(map, path);

        return this with
        {
            Fighters = [.. Fighters.Select(Mapped)],
            Removed = [.. Removed.Select(Mapped)],
            LootMarks = MapLootMarks(map, $"{path}.loot"),
        };

        Fighter Mapped(Fighter fighter) =>
            fighter.WithEntryReferences(map, $"{path}.{fighter.Id.Value:N}") with { GroupKey = groupKeys[fighter.Id] };
    }

    // Two marks can name the same item once their entry ids are mapped, the handed out one is kept.
    private IReadOnlyList<LootMark> MapLootMarks(EntryReferenceMap map, string path)
    {
        var items = map.Loot(path, [.. LootMarks.Select(mark => mark.Item)]);

        return
        [
            .. LootMarks.Select((mark, index) => mark.WithItem(items[index]))
                .GroupBy(mark => mark.Key)
                .Select(same => same.FirstOrDefault(mark => mark.IsHandedOut) ?? same.First()),
        ];
    }

    private Dictionary<FighterId, string> MapGroupKeys(EntryReferenceMap map, string path)
    {
        var taken = Known.Select(fighter => fighter.GroupKey).ToHashSet(StringComparer.Ordinal);
        var claimed = new Dictionary<string, string>(StringComparer.Ordinal);
        var keys = new Dictionary<FighterId, string>();

        foreach (var fighter in Known)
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
        new SessionFight(encounterId, 0, null, [], null, [], []).Join(contenders);

    internal SessionFight Join(IReadOnlyList<Contender> contenders) =>
        contenders.Aggregate(this, (fight, contender) => (contender.CompanionArticleId is null ? fight : fight.With(contender)).WithNew(
            contender, contender.Quantity - fight.Known.Count(fighter => IsSame(fighter, contender)))).WithTurn();

    internal SessionFight Add(IReadOnlyList<Contender> contenders)
    {
        EnsureRunning();

        return contenders.Aggregate(this, (fight, contender) =>
            contender.IsUnique ? fight.WithUnique(contender)
            : contender.HazardId is not null ? fight.WithHazard(contender)
            : fight.WithNew(contender, contender.Quantity)).WithTurn();
    }

    internal SessionFight With(
        int round, FighterId? activeFighterId, IReadOnlyList<FighterState> states, IReadOnlyCollection<FighterId> removedIds)
    {
        EnsureRunning();

        if (round is < 0 or > MaxRounds)
        {
            throw new DomainException($"The round is 0 to {MaxRounds}.");
        }

        var known = Known.ToDictionary(fighter => fighter.Id);
        if (states.DistinctBy(state => state.FighterId).Count() != states.Count
            || states.Any(state => !known.ContainsKey(state.FighterId)))
        {
            throw new DomainException("Every fighter belongs to this fight and is listed once.");
        }

        var listed = states.Select(state => state.FighterId).ToHashSet();
        if (removedIds.Any(id => listed.Contains(id) || !known.ContainsKey(id)))
        {
            throw new DomainException("A removed fighter belongs to this fight and is not listed as well.");
        }

        Fighter[] fighters =
        [
            .. states.Select(state => known[state.FighterId].With(state)),
            .. Fighters.Where(fighter => !listed.Contains(fighter.Id) && !removedIds.Contains(fighter.Id)),
        ];
        EnsureRoom(fighters.Length);

        if (fighters.GroupBy(fighter => fighter.GroupKey).Any(group => group.DistinctBy(fighter => fighter.Initiative).Count() > 1))
        {
            throw new DomainException("Equal monsters share one initiative.");
        }

        (round, activeFighterId) = PassedOn(round, activeFighterId, fighters);
        EnsureTurn(round, activeFighterId, fighters);

        return this with
        {
            Round = round,
            ActiveFighterId = activeFighterId,
            Fighters = fighters,
            Removed =
            [
                .. Removed.Where(fighter => !listed.Contains(fighter.Id))
                    .Concat(Fighters.Where(fighter => removedIds.Contains(fighter.Id)))
                    .TakeLast(MaxFighters),
            ],
        };
    }

    // Works on an ended fight too, because loot is shared out after it.
    internal SessionFight MarkLoot(IReadOnlyList<LootMark> marks)
    {
        var known = Known.Select(fighter => fighter.Id).ToHashSet();
        if (marks.Any(mark => !known.Contains(mark.FighterId)))
        {
            throw new DomainException("Loot belongs to a fighter of this fight.");
        }

        var changed = marks.DistinctBy(mark => mark.Key).ToDictionary(mark => mark.Key);
        if (changed.Count != marks.Count)
        {
            throw new DomainException("Every loot item of a fighter is listed once.");
        }

        var kept = LootMarks.Select(mark => mark.Key).ToHashSet();
        LootMark[] result =
        [
            .. LootMarks.Select(mark => changed.GetValueOrDefault(mark.Key, mark))
                .Concat(marks.Where(mark => !kept.Contains(mark.Key)))
                .Where(mark => !mark.IsEmpty),
        ];

        return result.Length > MaxLootMarks
            ? throw new DomainException($"A fight keeps at most {MaxLootMarks} marks of loot.")
            : this with { LootMarks = result };
    }

    // An ended fight keeps what its NPCs had, whatever happens to them later.
    internal SessionFight End(Instant now, IReadOnlyDictionary<ArticleId, NpcVitals> npcVitals)
    {
        return IsEnded
            ? this
            : this with { EndedAt = now, Fighters = [.. Fighters.Select(Kept)], Removed = [.. Removed.Select(Kept)] };

        Fighter Kept(Fighter fighter) =>
            fighter.LiveNpcId is { } id && npcVitals.GetValueOrDefault(id) is { } vitals ? fighter.Showing(vitals) : fighter;
    }

    internal SessionFight WithNpcMaximum(ArticleId npcId, int? maximum)
    {
        return this with { Fighters = [.. Fighters.Select(Changed)], Removed = [.. Removed.Select(Changed)] };

        Fighter Changed(Fighter fighter) => fighter.LiveNpcId == npcId ? fighter.WithStatblockMaximum(maximum) : fighter;
    }

    internal SessionFight Reopen() => this with { EndedAt = null };

    private static bool IsSame(Fighter fighter, Contender contender) =>
        (contender.CombatantId is not null && fighter.CombatantId == contender.CombatantId)
        || (contender.HazardId is not null && fighter.HazardId == contender.HazardId)
        || (contender.IsUnique
            && (fighter.GroupKey == contender.GroupKey
                || (contender.CharacterId is not null && fighter.CharacterId == contender.CharacterId)
                || (contender.CompanionArticleId is not null && fighter.Source?.NpcId == contender.CompanionArticleId)));

    // An NPC may have joined the group or left it since it came into the fight.
    private SessionFight With(Contender contender) =>
        this with { Fighters = [.. Fighters.Select(fighter => IsSame(fighter, contender) ? fighter.As(contender) : fighter)] };

    private SessionFight WithUnique(Contender contender)
    {
        if (Fighters.Any(fighter => IsSame(fighter, contender)))
        {
            return With(contender);
        }

        if (Removed.FirstOrDefault(fighter => IsSame(fighter, contender)) is not { } returning)
        {
            return WithNew(contender, 1);
        }

        EnsureRoom(Fighters.Count + 1);

        return this with
        {
            Fighters = [.. Fighters, returning.As(contender) with { IsOut = false }],
            Removed = [.. Removed.Where(fighter => fighter.Id != returning.Id)],
        };
    }

    // A hazard never stands there more often than the encounter has it, and whoever was removed comes back.
    private SessionFight WithHazard(Contender contender)
    {
        var standing = Fighters.FirstOrDefault(fighter => IsSame(fighter, contender));
        var missing = contender.Quantity - Fighters.Count(fighter => IsSame(fighter, contender));
        Fighter[] returning = [.. Removed.Where(fighter => IsSame(fighter, contender)).Take(Math.Max(0, missing))];
        EnsureRoom(Fighters.Count + returning.Length);

        var fight = this with
        {
            Fighters =
            [
                .. Fighters,
                .. returning.Select(fighter => fighter with
                {
                    IsOut = false,
                    Initiative = standing is null ? fighter.Initiative : standing.Initiative,
                }),
            ],
            Removed = [.. Removed.Except(returning)],
        };

        return fight.WithNew(contender, missing - returning.Length);
    }

    private SessionFight WithNew(Contender contender, int count)
    {
        if (count <= 0)
        {
            return this;
        }

        EnsureRoom(Fighters.Count + count);

        var groupKey = contender.FindGroupKeyAmong(Known.Select(fighter => fighter.GroupKey).ToHashSet());
        var number = Known.Where(fighter => fighter.GroupKey == groupKey)
            .Select(fighter => fighter.Number).DefaultIfEmpty(0).Max();
        var initiative = Fighters.FirstOrDefault(fighter => fighter.GroupKey == groupKey) is { } standing
            ? standing.Initiative
            : contender.Initiative;

        return this with
        {
            Fighters =
            [
                .. Fighters,
                .. Enumerable.Range(number + 1, count).Select(next => Fighter.Of(contender, groupKey, next, initiative)),
            ],
        };
    }

    private SessionFight WithTurn() =>
        Round > 0 && ActiveFighterId is null
            ? this with { ActiveFighterId = Fighters.FirstOrDefault(fighter => fighter.TakesTurns)?.Id }
            : this;

    // A client of an earlier release has waiting hazards in its order, among those without initiative, and gives them the turn.
    private (int Round, FighterId? ActiveFighterId) PassedOn(int round, FighterId? activeFighterId, Fighter[] fighters)
    {
        // A hazard that has just left the initiative still stands where it had the turn.
        var leftInitiative = Fighters.FirstOrDefault(fighter => fighter.Id == activeFighterId)?.Initiative;
        Fighter[] order =
        [
            .. fighters.OrderByDescending(fighter =>
                fighter.Initiative ?? (fighter.Id == activeFighterId ? leftInitiative : null) ?? int.MinValue),
        ];
        var position = Array.FindIndex(order, fighter => fighter.Id == activeFighterId);
        if (round == 0 || position < 0 || order[position] is not { IsWaiting: true, IsOut: false })
        {
            return (round, activeFighterId);
        }

        Fighter[] following = [.. order[position..].Concat(order[..position]).Where(fighter => fighter.TakesTurns)];
        var next = following.FirstOrDefault(fighter => !fighter.IsDown) ?? following.FirstOrDefault();
        var isNextRound = Round > 0 && next is not null && Array.IndexOf(order, next) < position;

        return (isNextRound ? Math.Min(round + 1, MaxRounds) : round, next?.Id);
    }

    private void EnsureRunning()
    {
        if (IsEnded)
        {
            throw new DomainException("This fight has ended.");
        }
    }

    private static void EnsureTurn(int round, FighterId? activeFighterId, Fighter[] fighters)
    {
        if (round == 0 && activeFighterId is not null)
        {
            throw new DomainException("Nobody acts before the first round.");
        }

        var acting = fighters.Where(fighter => fighter.TakesTurns).ToList();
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
