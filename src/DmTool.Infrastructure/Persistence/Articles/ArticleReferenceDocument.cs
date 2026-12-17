using DmTool.Domain.Articles;

namespace DmTool.Infrastructure.Persistence.Articles;

internal sealed record ArticleReferenceDocument(string Field, ArticleId Target);
