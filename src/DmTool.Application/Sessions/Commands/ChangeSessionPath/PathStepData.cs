using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions.Commands.ChangeSessionPath;

public sealed record PathStepData(SessionPathStepId? Id, ArticleId? SceneId, string? Note);
