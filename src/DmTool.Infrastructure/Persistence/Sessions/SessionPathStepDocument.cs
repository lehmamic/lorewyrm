using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record SessionPathStepDocument(SessionPathStepId Id, ArticleId? SceneId, string? Note, Instant At);
