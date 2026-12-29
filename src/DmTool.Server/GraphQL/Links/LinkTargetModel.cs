using DmTool.Application.Links;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;
using HotChocolate.Types.Relay;

namespace DmTool.Server.GraphQL.Links;

[GraphQLName("LinkTarget")]
[GraphQLDescription("An entry that texts can link to, only as far as the viewer may open it.")]
public sealed record LinkTargetModel(
    LinkTargetKind Kind,
    [property: GraphQLIgnore] Guid Id,
    string Name,
    IReadOnlyList<string> Aliases,
    ArticleCategory? Category,
    bool IsCampaignArticle,
    [property: GraphQLDescription("Names and aliases in the languages that are not shown, so that a search finds them.")]
    IReadOnlyList<string> SearchTexts,
    [property: GraphQLDescription(
        "The names and aliases in every language, so that a text links in whatever language it is written. "
        + "Empty for a name without a language, as of a character.")]
    IReadOnlyList<LinkTextModel> Texts)
{
    [GraphQLType<NonNullType<IdType>>]
    [GraphQLDescription("The global id of the article, character or stat block.")]
    public string GetTargetId([Service] INodeIdSerializer ids) => Kind switch
    {
        LinkTargetKind.Article => ids.Format("Article", ArticleId.From(Id)),
        LinkTargetKind.Character => ids.Format("Character", CharacterId.From(Id)),
        LinkTargetKind.Statblock => ids.Format("Statblock", StatblockId.From(Id)),
        _ => throw new InvalidOperationException($"Links to {Kind} are not known."),
    };

    public static LinkTargetModel From(LinkTargetResponse target) =>
        new(
            target.Kind,
            target.Id,
            target.Name,
            target.Aliases,
            target.Category,
            target.IsCampaignArticle,
            target.SearchTexts,
            [.. target.Texts.Select(LinkTextModel.From)]);
}
