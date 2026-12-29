using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.UpdateArticle;

public sealed record UpdateArticleCommand(
    ArticleId ArticleId,
    string Name,
    ArticleCategory Category,
    ArticleStatus? Status,
    string? Summary,
    string? Content,
    ArticleId? ParentId,
    IReadOnlyList<ArticleReferenceData> References,
    IReadOnlyList<SceneTransitionData>? Transitions = null,
    NpcDetailsData? Npc = null,
    IReadOnlyList<string>? Aliases = null,
    string? Role = null,
    string? Language = null,
    IReadOnlyList<ArticleTextData>? OtherTexts = null,
    // For clients that send back the text they showed without naming its language.
    bool KeepsShownLanguage = false) : ICommand<ArticleResponse>;
