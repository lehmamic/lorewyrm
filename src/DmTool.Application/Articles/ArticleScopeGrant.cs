using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed record ArticleScopeGrant(ArticleScope Scope, bool CanEdit);
