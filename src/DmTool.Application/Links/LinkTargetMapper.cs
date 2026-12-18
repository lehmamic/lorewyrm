using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.Application.Links;

internal static class LinkTargetMapper
{
    public static LinkTargetResponse ToLinkTarget(this Article article) =>
        new(LinkTargetKind.Article, article.Id.Value, article.Name, article.Aliases, article.Category, article.Scope.IsCampaign);

    public static LinkTargetResponse ToLinkTarget(this Character character) =>
        new(LinkTargetKind.Character, character.Id.Value, character.Name ?? string.Empty, character.Aliases);

    public static LinkTargetResponse ToLinkTarget(this Statblock statblock) =>
        new(LinkTargetKind.Statblock, statblock.Id.Value, statblock.Name, []);
}
