using DmTool.Application.Articles;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Links;

internal static class LinkTargetMapper
{
    public static LinkTargetResponse ToLinkTarget(this Article article, ContentLanguage reader)
    {
        var text = article.TextFor(reader);

        return new(
            LinkTargetKind.Article, article.Id.Value, text.Name, text.Aliases, article.Category, article.Scope.IsCampaign)
        {
            SearchTexts = article.SearchTextsBeside(text, withSummaries: false),
            Texts =
            [
                .. article.Texts
                    .OrderBy(written => written.Language.Value, StringComparer.Ordinal)
                    .Select(written => new LinkTextResponse(written.Language.Value, written.Name, written.Aliases)),
            ],
        };
    }

    public static LinkTargetResponse ToLinkTarget(this Character character) =>
        new(LinkTargetKind.Character, character.Id.Value, character.Name ?? string.Empty, character.Aliases);

    public static LinkTargetResponse ToLinkTarget(this Statblock statblock) =>
        new(LinkTargetKind.Statblock, statblock.Id.Value, statblock.Name, []);
}
