using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Sessions;

[Mapper]
internal static partial class SessionMapper
{
    [MapperIgnoreSource(nameof(Session.CampaignId))]
    [MapperIgnoreSource(nameof(Session.Proposals))]
    [MapperIgnoreSource(nameof(Session.LiveProposals))]
    [MapperIgnoreSource(nameof(Session.Plan))]
    [MapperIgnoreSource(nameof(Session.Run))]
    [MapperIgnoreSource(nameof(Session.DeletedAt))]
    [MapperIgnoreSource(nameof(Session.IsDeleted))]
    [MapperIgnoreSource(nameof(Session.PollCancelledAt))]
    [MapperIgnoreSource(nameof(Session.Version))]
    public static partial SessionResponse ToResponse(
        this Session session,
        SessionReferenceResponse campaign,
        IReadOnlyList<DateProposalResponse> proposals,
        IReadOnlyList<SessionVoterResponse> voters,
        bool viewerCanEdit,
        bool viewerCanVote,
        SessionPlanResponse? plan,
        SessionRunResponse? run);

    public static partial PrepTaskResponse ToResponse(this PrepTask task);

    [MapperIgnoreSource(nameof(SessionFight.IsEnded))]
    [MapperIgnoreSource(nameof(SessionFight.Known))]
    [MapperIgnoreSource(nameof(SessionFight.LiveNpcIds))]
    [MapperIgnoreSource(nameof(SessionFight.Fighters))]
    [MapperIgnoreSource(nameof(SessionFight.Removed))]
    public static partial SessionFightResponse ToResponse(
        this SessionFight fight, IReadOnlyList<FighterResponse> fighters, IReadOnlyList<FighterResponse> removedFighters);

    [MapperIgnoreSource(nameof(Fighter.LiveNpcId))]
    [MapperIgnoreSource(nameof(Fighter.IsWaiting))]
    [MapperIgnoreSource(nameof(Fighter.TakesTurns))]
    [MapperIgnoreSource(nameof(Fighter.Name))]
    [MapperIgnoreSource(nameof(Fighter.MaximumHitPoints))]
    [MapperIgnoreSource(nameof(Fighter.OverriddenMaximumHitPoints))]
    [MapProperty(nameof(Fighter.ShownMaximumHitPoints), nameof(FighterResponse.MaximumHitPoints))]
    [MapProperty([nameof(Fighter.Source), nameof(CombatantSource.EntryId)], [nameof(FighterResponse.EntryId)])]
    [MapProperty([nameof(Fighter.Source), nameof(CombatantSource.StatblockId)], [nameof(FighterResponse.StatblockId)])]
    [MapProperty([nameof(Fighter.Source), nameof(CombatantSource.NpcId)], [nameof(FighterResponse.NpcId)])]
    public static partial FighterResponse ToResponse(this Fighter fighter, string name);

    private static LootMarkResponse ToResponse(LootMark mark) =>
        new(
            mark.FighterId.Value,
            mark.Item.EntryId?.Value,
            mark.Item.Text,
            mark.Number,
            mark.Rolls,
            mark.IsHandedOut,
            mark.CharacterId?.Value);

    private static Guid MapEncounterId(EncounterId id) => id.Value;

    private static Guid MapFighterId(FighterId id) => id.Value;

    private static Guid MapCombatantId(CombatantId id) => id.Value;

    private static Guid MapCharacterId(CharacterId id) => id.Value;

    private static string MapEntryId(CompendiumEntryId id) => id.Value;

    private static Guid MapStatblockId(StatblockId id) => id.Value;

    private static Guid MapHazardId(HazardId id) => id.Value;

    private static Guid MapArticleId(ArticleId id) => id.Value;

    private static Guid MapSessionId(SessionId id) => id.Value;

    private static Guid MapPrepTaskId(PrepTaskId id) => id.Value;
}
