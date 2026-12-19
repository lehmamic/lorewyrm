using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using DmTool.Domain.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionPathStep")]
[GraphQLDescription("Either a scene or a note.")]
public sealed record SessionPathStepModel(
    [property: ID("SessionPathStep")] SessionPathStepId StepId,
    [property: ID("Article")] ArticleId? SceneId,
    string? SceneName,
    [property: GraphQLDescription("False when the scene was deleted since.")] bool IsSceneAvailable,
    string? Note,
    Instant At)
{
    public static SessionPathStepModel From(SessionPathStepResponse step) =>
        new(
            SessionPathStepId.From(step.Id),
            step.SceneId is { } sceneId ? ArticleId.From(sceneId) : null,
            step.SceneName,
            step.IsSceneAvailable,
            step.Note,
            step.At);
}
