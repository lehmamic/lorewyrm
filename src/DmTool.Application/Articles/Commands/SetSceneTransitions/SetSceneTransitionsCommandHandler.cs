using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Articles.Commands.SetSceneTransitions;

public sealed class SetSceneTransitionsCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ArticleResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<SetSceneTransitionsCommand, ArticleResponse>
{
    public async ValueTask<ArticleResponse> Handle(
        SetSceneTransitionsCommand command, CancellationToken cancellationToken)
    {
        var scene = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(scene.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);

        await articles.ReplaceTransitionsAsync(
            scene, command.Transitions, clock.GetCurrentInstant(), cancellationToken);
        await articles.UpdateAsync(scene, cancellationToken);

        return await responses.CreateAsync(scene, grant, cancellationToken);
    }
}
