using System.ComponentModel;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.AddDateProposal;
using DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;
using DmTool.Application.Sessions.Commands.ChangeSessionScenes;
using DmTool.Application.Sessions.Commands.CreateSession;
using DmTool.Application.Sessions.Commands.FixSessionDate;
using DmTool.Application.Sessions.Commands.OpenDatePoll;
using DmTool.Application.Sessions.Commands.ProposeDate;
using DmTool.Application.Sessions.Commands.ScheduleSession;
using DmTool.Application.Sessions.Commands.SetSessionCharacterPresence;
using DmTool.Application.Sessions.Commands.SetSessionNpc;
using DmTool.Application.Sessions.Commands.VoteOnDate;
using DmTool.Application.Sessions.Queries.GetSession;
using DmTool.Application.Sessions.Queries.ListCampaignSessions;
using DmTool.Application.Sessions.Queries.ListFreeSessionDates;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;
using ModelContextProtocol.Server;
using NodaTime;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class SessionTools(IMediator mediator)
{
    [McpServerTool(Name = "list_sessions", ReadOnly = true)]
    [Description("Lists the sessions of a campaign with status, date and date poll; for game masters also the plan (scenes, prep tasks, guest world).")]
    public async Task<IReadOnlyList<SessionResponse>> ListSessions(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListCampaignSessionsQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "get_session", ReadOnly = true)]
    [Description("Returns one session with status, date and date poll; for game masters also the plan and the run (path of played scenes, live notes, fights).")]
    public async Task<SessionResponse> GetSession(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetSessionQuery(SessionId.From(sessionId)), cancellationToken));

    [McpServerTool(Name = "list_free_session_dates", ReadOnly = true)]
    [Description("Returns the next dates of the rhythm of the campaign in periods that hold no session and no open date poll. The period follows the rhythm: the week, two weeks or the month. Empty when the campaign has no fixed rhythm.")]
    public async Task<IReadOnlyList<LocalDateTime>> ListFreeSessionDates(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("Only dates after this one, usually now, " + McpDates.Hint + ".")] string after,
        [Description("How many dates to return.")] int count = 4,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListFreeSessionDatesQuery(CampaignId.From(campaignId), McpDates.Parse(after), count), cancellationToken));

    [McpServerTool(Name = "create_session")]
    [Description("Creates a session in a campaign (game master). Without a date it is a draft; continue with open_date_poll or schedule_session. Only with the user's consent.")]
    public async Task<SessionResponse> CreateSession(
        [Description("The id of the campaign (a UUID).")] Guid campaignId,
        [Description("The title of the session.")] string title,
        [Description("The date, " + McpDates.Hint + ".")] string? date = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateSessionCommand(
                CampaignId.From(campaignId), title, date is null ? null : McpDates.Parse(date)), cancellationToken));

    [McpServerTool(Name = "schedule_session")]
    [Description("Sets the date of a session without a poll (game master). The players are notified. Only with the user's consent.")]
    public async Task<SessionResponse> ScheduleSession(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The date, " + McpDates.Hint + ".")] string date,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ScheduleSessionCommand(SessionId.From(sessionId), McpDates.Parse(date)), cancellationToken));

    [McpServerTool(Name = "open_date_poll")]
    [Description("Starts a date poll for a session (game master). The players are notified. list_free_session_dates suggests dates. Only with the user's consent.")]
    public async Task<SessionResponse> OpenDatePoll(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The proposed dates, each " + McpDates.Hint + ".")] IReadOnlyList<string> dates,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new OpenDatePollCommand(SessionId.From(sessionId), [.. dates.Select(McpDates.Parse)]), cancellationToken));

    [McpServerTool(Name = "add_date_proposal")]
    [Description("Adds a date to the running poll as the game master. Players use propose_session_date. Only with the user's consent.")]
    public async Task<SessionResponse> AddDateProposal(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The proposed date, " + McpDates.Hint + ".")] string date,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new AddDateProposalCommand(SessionId.From(sessionId), McpDates.Parse(date)), cancellationToken));

    [McpServerTool(Name = "fix_session_date")]
    [Description("Ends the date poll with one of its proposals (game master). The players are notified. Only with the user's consent.")]
    public async Task<SessionResponse> FixSessionDate(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The id of the proposal (a UUID), from the proposals of the session.")] Guid proposalId,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new FixSessionDateCommand(SessionId.From(sessionId), DateProposalId.From(proposalId)), cancellationToken));

    [McpServerTool(Name = "change_session_prep_tasks")]
    [Description("Replaces all prep tasks of a session (game master). Read the session first and pass the existing tasks with their ids, otherwise they are lost.")]
    public async Task<SessionResponse> ChangeSessionPrepTasks(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("All prep tasks in order: id (leave it out for a new task), text and isDone.")] IReadOnlyList<PrepTaskData> tasks,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeSessionPrepTasksCommand(SessionId.From(sessionId), tasks), cancellationToken));

    [McpServerTool(Name = "change_session_scenes")]
    [Description("Replaces the planned scenes of a session (game master): where it starts and which scenes are expected. Read the session first and pass what should stay: a scene you leave out is removed, also the start scene. Scenes are articles of category Scene.")]
    public async Task<SessionResponse> ChangeSessionScenes(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("All expected scene ids in order.")] IReadOnlyList<Guid> expectedSceneIds,
        [Description("The id of the scene the session starts with. Leaving it out removes the current start scene.")] Guid? startSceneId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeSessionScenesCommand(
                SessionId.From(sessionId),
                startSceneId is { } start ? ArticleId.From(start) : null,
                [.. expectedSceneIds.Select(ArticleId.From)]), cancellationToken));

    [McpServerTool(Name = "set_session_npc")]
    [Description("Adds an NPC to a scene for one session only, or removes it again (game master). set_article_npc assigns it to the scene for good.")]
    public async Task<SessionResponse> SetSessionNpc(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The id of the scene (a UUID).")] Guid sceneId,
        [Description("The id of the NPC (a UUID).")] Guid npcId,
        [Description("True to add, false to remove.")] bool isPresent = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetSessionNpcCommand(SessionId.From(sessionId), ArticleId.From(sceneId), ArticleId.From(npcId), isPresent), cancellationToken));

    [McpServerTool(Name = "set_session_character_presence")]
    [Description("Marks a character as absent from one session only, or as present again (game master). Every character is present by default; the run of the session lists the absent ones.")]
    public async Task<SessionResponse> SetSessionCharacterPresence(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The id of the character (a UUID).")] Guid characterId,
        [Description("False to mark as absent, true to mark as present again.")] bool isPresent,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetSessionCharacterPresenceCommand(SessionId.From(sessionId), CharacterId.From(characterId), isPresent), cancellationToken));

    [McpServerTool(Name = "vote_on_session_date")]
    [Description("Answers one proposal of a date poll as the signed-in player. Only with the user's consent.")]
    public async Task<SessionResponse> VoteOnSessionDate(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The id of the proposal (a UUID), from the proposals of the session.")] Guid proposalId,
        [Description("Yes, Maybe or No; null withdraws the vote.")] DateVote? vote,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new VoteOnDateCommand(SessionId.From(sessionId), DateProposalId.From(proposalId), vote), cancellationToken));

    [McpServerTool(Name = "propose_session_date")]
    [Description("Proposes another date in a running poll as the signed-in player. The game masters are notified. Only with the user's consent.")]
    public async Task<SessionResponse> ProposeSessionDate(
        [Description("The id of the session (a UUID).")] Guid sessionId,
        [Description("The proposed date, " + McpDates.Hint + ".")] string date,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ProposeDateCommand(SessionId.From(sessionId), McpDates.Parse(date)), cancellationToken));
}
