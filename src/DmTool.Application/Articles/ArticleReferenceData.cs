using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record ArticleReferenceData(string Field, ArticleId TargetId);
