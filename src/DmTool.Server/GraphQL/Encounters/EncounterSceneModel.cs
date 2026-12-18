using DmTool.Application.Encounters;
using DmTool.Domain.Articles;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("EncounterScene")]
public sealed record EncounterSceneModel([property: ID("Article")] ArticleId ArticleId, string Name)
{
    public static EncounterSceneModel From(EncounterLinkResponse scene) =>
        new(Domain.Articles.ArticleId.From(scene.Id), scene.Name);
}
