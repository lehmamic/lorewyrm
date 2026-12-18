using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.SetSceneTransitions;

public sealed record SetSceneTransitionsCommand(ArticleId ArticleId, IReadOnlyList<SceneTransitionData> Transitions)
    : ICommand<ArticleResponse>;
