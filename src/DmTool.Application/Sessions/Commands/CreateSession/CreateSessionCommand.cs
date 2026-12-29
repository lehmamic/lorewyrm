using DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.CreateSession;

public sealed record CreateSessionCommand(
    CampaignId CampaignId,
    string Title,
    LocalDateTime? Date,
    ArticleId? StartSceneId = null,
    IReadOnlyList<ArticleId>? ExpectedSceneIds = null,
    IReadOnlyList<PrepTaskData>? PrepTasks = null,
    WorldId? GuestWorldId = null) : ICommand<SessionResponse>;
