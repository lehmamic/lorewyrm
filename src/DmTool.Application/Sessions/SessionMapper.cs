using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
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
    [MapperIgnoreSource(nameof(SessionFight.Fighters))]
    public static partial SessionFightResponse ToResponse(this SessionFight fight, IReadOnlyList<FighterResponse> fighters);

    [MapperIgnoreSource(nameof(Fighter.Name))]
    [MapperIgnoreSource(nameof(Fighter.EntryId))]
    public static partial FighterResponse ToResponse(this Fighter fighter, string name);

    private static Guid MapEncounterId(EncounterId id) => id.Value;

    private static Guid MapFighterId(FighterId id) => id.Value;

    private static Guid MapCombatantId(CombatantId id) => id.Value;

    private static Guid MapCharacterId(CharacterId id) => id.Value;

    private static string MapEntryId(CompendiumEntryId id) => id.Value;

    private static Guid MapSessionId(SessionId id) => id.Value;

    private static Guid MapPrepTaskId(PrepTaskId id) => id.Value;
}
