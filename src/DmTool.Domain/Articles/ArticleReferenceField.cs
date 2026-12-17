using System.Collections.Immutable;

namespace DmTool.Domain.Articles;

public sealed record ArticleReferenceField(string Name, ImmutableArray<ArticleCategory> Targets);
