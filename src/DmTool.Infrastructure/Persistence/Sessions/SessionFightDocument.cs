using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionFightDocument(
    EncounterId EncounterId,
    int Round,
    FighterId? ActiveFighterId,
    IReadOnlyList<FighterDocument> Fighters,
    Instant? EndedAt,
    IReadOnlyList<FighterDocument>? Removed = null,
    IReadOnlyList<LootMarkDocument>? LootMarks = null)
{
    public static SessionFightDocument From(SessionFight fight) =>
        new(
            fight.EncounterId,
            fight.Round,
            fight.ActiveFighterId,
            [.. fight.Fighters.Select(FighterDocument.From)],
            fight.EndedAt,
            [.. fight.Removed.Select(FighterDocument.From)],
            [.. fight.LootMarks.Select(LootMarkDocument.From)]);

    public SessionFight ToFight() =>
        new(
            EncounterId,
            Round,
            ActiveFighterId,
            [.. Fighters.Select(fighter => fighter.ToFighter())],
            EndedAt,
            [.. (Removed ?? []).Select(fighter => fighter.ToFighter())],
            [.. (LootMarks ?? []).Select(mark => mark.ToMark())]);
}
