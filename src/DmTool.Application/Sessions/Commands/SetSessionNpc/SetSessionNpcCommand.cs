using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionNpc;

public sealed record SetSessionNpcCommand(SessionId SessionId, ArticleId SceneId, ArticleId NpcId, bool IsPresent)
    : ICommand<SessionResponse>;
