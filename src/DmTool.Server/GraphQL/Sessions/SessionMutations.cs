using DmTool.Application.Encounters;
using DmTool.Application.Sessions.Commands.AddDateProposal;
using DmTool.Application.Sessions.Commands.AddSessionFighters;
using DmTool.Application.Sessions.Commands.MarkSessionFightLoot;
using DmTool.Application.Sessions.Commands.CancelDatePoll;
using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Application.Sessions.Commands.ChangeSessionGuestWorld;
using DmTool.Application.Sessions.Commands.ChangeSessionNotes;
using DmTool.Application.Sessions.Commands.ChangeSessionPath;
using DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;
using DmTool.Application.Sessions.Commands.ChangeSessionScenes;
using DmTool.Application.Sessions.Commands.ClearSessionDate;
using DmTool.Application.Sessions.Commands.CreateSession;
using DmTool.Application.Sessions.Commands.DeleteSession;
using DmTool.Application.Sessions.Commands.EndSessionFight;
using DmTool.Application.Sessions.Commands.FixSessionDate;
using DmTool.Application.Sessions.Commands.MarkSessionPlayed;
using DmTool.Application.Sessions.Commands.OpenDatePoll;
using DmTool.Application.Sessions.Commands.ProposeDate;
using DmTool.Application.Sessions.Commands.RemoveDateProposal;
using DmTool.Application.Sessions.Commands.RenameSession;
using DmTool.Application.Sessions.Commands.ReopenDatePoll;
using DmTool.Application.Sessions.Commands.ReopenPlayedSession;
using DmTool.Application.Sessions.Commands.ReopenSessionFight;
using DmTool.Application.Sessions.Commands.RestoreDateProposal;
using DmTool.Application.Sessions.Commands.RestoreSession;
using DmTool.Application.Sessions.Commands.ScheduleSession;
using DmTool.Application.Sessions.Commands.SetSessionCharacterPresence;
using DmTool.Application.Sessions.Commands.SetSessionNpc;
using DmTool.Application.Sessions.Commands.StartSessionFight;
using DmTool.Application.Sessions.Commands.VoteOnDate;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Errors;
using Mediator;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[MutationType]
internal static partial class SessionMutations
{
    [Error<ValidationError>]
    public static async Task<SessionModel> CreateSessionAsync(
        [ID("Campaign")] CampaignId campaignId,
        string title,
        LocalDateTime? date,
        [ID("Article")] ArticleId? startSceneId,
        [ID("Article")] IReadOnlyList<ArticleId>? expectedSceneIds,
        IReadOnlyList<PrepTaskData>? prepTasks,
        [ID("World")] WorldId? guestWorldId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(
            new CreateSessionCommand(campaignId, title, date, startSceneId, expectedSceneIds, prepTasks, guestWorldId),
            cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> RenameSessionAsync(
        [ID("Session")] SessionId id,
        string title,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new RenameSessionCommand(id, title), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ScheduleSessionAsync(
        [ID("Session")] SessionId id,
        LocalDateTime date,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ScheduleSessionCommand(id, date), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ClearSessionDateAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ClearSessionDateCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> MarkSessionPlayedAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new MarkSessionPlayedCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ReopenPlayedSessionAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ReopenPlayedSessionCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> OpenDatePollAsync(
        [ID("Session")] SessionId id,
        IReadOnlyList<LocalDateTime> dates,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new OpenDatePollCommand(id, dates), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> CancelDatePollAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new CancelDatePollCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ReopenDatePollAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ReopenDatePollCommand(id), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> AddDateProposalAsync(
        [ID("Session")] SessionId id,
        LocalDateTime date,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new AddDateProposalCommand(id, date), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> RemoveDateProposalAsync(
        [ID("Session")] SessionId id,
        [ID("DateProposal")] DateProposalId proposalId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new RemoveDateProposalCommand(id, proposalId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> RestoreDateProposalAsync(
        [ID("Session")] SessionId id,
        [ID("DateProposal")] DateProposalId proposalId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new RestoreDateProposalCommand(id, proposalId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> FixSessionDateAsync(
        [ID("Session")] SessionId id,
        [ID("DateProposal")] DateProposalId proposalId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new FixSessionDateCommand(id, proposalId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> VoteOnDateAsync(
        [ID("Session")] SessionId id,
        [ID("DateProposal")] DateProposalId proposalId,
        [GraphQLDescription("Null withdraws the vote.")] DateVote? vote,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new VoteOnDateCommand(id, proposalId, vote), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ProposeDateAsync(
        [ID("Session")] SessionId id,
        LocalDateTime date,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ProposeDateCommand(id, date), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionScenesAsync(
        [ID("Session")] SessionId id,
        [ID("Article")] ArticleId? startSceneId,
        [ID("Article")] IReadOnlyList<ArticleId> expectedSceneIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ChangeSessionScenesCommand(id, startSceneId, expectedSceneIds), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionPrepTasksAsync(
        [ID("Session")] SessionId id,
        IReadOnlyList<PrepTaskData> tasks,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ChangeSessionPrepTasksCommand(id, tasks), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionGuestWorldAsync(
        [ID("Session")] SessionId id,
        [ID("World")] WorldId? worldId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ChangeSessionGuestWorldCommand(id, worldId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Adds an NPC to a scene for this session only, or removes it again.")]
    public static async Task<SessionModel> SetSessionNpcAsync(
        [ID("Session")] SessionId id,
        [ID("Article")] ArticleId sceneId,
        [ID("Article")] ArticleId npcId,
        bool isPresent,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new SetSessionNpcCommand(id, sceneId, npcId, isPresent), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Sets whether a character is present in this session only. Every character is present by default.")]
    public static async Task<SessionModel> SetSessionCharacterPresenceAsync(
        [ID("Session")] SessionId id,
        [ID("Character")] CharacterId characterId,
        bool isPresent,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new SetSessionCharacterPresenceCommand(id, characterId, isPresent), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionPathAsync(
        [ID("Session")] SessionId id,
        IReadOnlyList<PathStepData> steps,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ChangeSessionPathCommand(id, steps), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionNotesAsync(
        [ID("Session")] SessionId id,
        string notes,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ChangeSessionNotesCommand(id, notes), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> StartSessionFightAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        [DefaultValue("en")] string locale,
        [GraphQLDescription("Null starts the fight as prepared, or joins who is missing to a running fight.")]
        FightSelectionData? selection,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(
            new StartSessionFightCommand(id, encounterId, locale, selection), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Adds fighters to a running fight. A character or an NPC that was removed comes back.")]
    public static async Task<SessionModel> AddSessionFightersAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        [ID("Character")] IReadOnlyList<CharacterId> characterIds,
        IReadOnlyList<CombatantData> combatants,
        [DefaultValue("en")] string locale,
        [GraphQLDescription("Hazards of the encounter whose missing copies join, and removed ones come back.")]
        [ID("Hazard")] IReadOnlyList<HazardId>? hazardIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(
            new AddSessionFightersCommand(id, encounterId, characterIds, combatants, locale, hazardIds), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ChangeSessionFightAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        int round,
        [ID("Fighter")] FighterId? activeFighterId,
        [GraphQLDescription("A removed fighter that is listed again comes back.")] IReadOnlyList<FighterData> fighters,
        [ID("Fighter")] IReadOnlyList<FighterId>? removedFighterIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(
            new ChangeSessionFightCommand(id, encounterId, round, activeFighterId, fighters, removedFighterIds), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> EndSessionFightAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new EndSessionFightCommand(id, encounterId), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> ReopenSessionFightAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new ReopenSessionFightCommand(id, encounterId), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Keeps rolls and check marks of loot in a running or ended fight. Marks that are not sent stay.")]
    public static async Task<SessionModel> MarkSessionFightLootAsync(
        [ID("Session")] SessionId id,
        [ID("Encounter")] EncounterId encounterId,
        IReadOnlyList<LootMarkData> marks,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new MarkSessionFightLootCommand(id, encounterId, marks), cancellationToken));

    [Error<ValidationError>]
    public static async Task<SessionModel> RestoreSessionAsync(
        [ID("Session")] SessionId id,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        SessionModel.From(await mediator.Send(new RestoreSessionCommand(id), cancellationToken));

    [Error<ValidationError>]
    [ID("Session")]
    public static async Task<SessionId> DeleteSessionAsync(
        [ID("Session")] SessionId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteSessionCommand(id), cancellationToken);
}
