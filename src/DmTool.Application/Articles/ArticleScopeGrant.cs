using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;

namespace DmTool.Application.Articles;

public sealed record ArticleScopeGrant(
    ArticleScope Scope, bool CanEdit, Campaign? Campaign = null, bool SeesOnlyPublished = false);
