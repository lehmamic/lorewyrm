using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionScenes;

public sealed record ChangeSessionScenesCommand(
    SessionId SessionId, ArticleId? StartSceneId, IReadOnlyList<ArticleId> ExpectedSceneIds) : ICommand<SessionResponse>;
