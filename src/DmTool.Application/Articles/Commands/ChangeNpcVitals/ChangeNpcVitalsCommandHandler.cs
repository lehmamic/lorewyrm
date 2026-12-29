using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.ChangeNpcVitals;

public sealed class ChangeNpcVitalsCommandHandler(
    IArticleRepository articles, ArticleScopes scopes, CurrentConditions conditions, ArticleResponses responses,
    IAuthorizationPolicy policy)
    : ICommandHandler<ChangeNpcVitalsCommand, ArticleResponse>
{
    public const int MaxRetries = 3;

    public async ValueTask<ArticleResponse> Handle(ChangeNpcVitalsCommand command, CancellationToken cancellationToken)
    {
        var sent = CurrentConditions.Parse(command.Conditions);

        for (var attempt = 0; ; attempt++)
        {
            var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
            var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
            article.EnsureIsNpc();

            var resolve = await conditions.LoadAsync(grant.Campaign!, sent, cancellationToken);
            var vitals = new NpcVitals(
                command.MaximumHitPoints, command.Damage, command.TemporaryHitPoints, resolve(sent));

            if (!vitals.Equals(article.Vitals?.Value))
            {
                article.ChangeVitals(vitals);
                try
                {
                    await articles.UpdateAsync(article, cancellationToken);
                }
                catch (ConcurrentChangeException) when (attempt < MaxRetries)
                {
                    continue;
                }
            }

            return await responses.CreateAsync(article, grant, cancellationToken);
        }
    }
}
