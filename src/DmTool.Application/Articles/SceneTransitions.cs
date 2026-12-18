using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Application.Articles;

internal static class SceneTransitions
{
    public static async Task ReplaceTransitionsAsync(
        this IArticleRepository articles,
        Article scene,
        IReadOnlyList<SceneTransitionData> transitions,
        Instant now,
        CancellationToken cancellationToken)
    {
        var ids = transitions.Select(transition => transition.TargetId)
            .Concat(scene.Transitions.Select(transition => transition.Target))
            .ToHashSet();
        var targets = (await articles.ListByIdsAsync(ids, cancellationToken))
            .Where(target => target.Scope == scene.Scope)
            .ToDictionary(target => target.Id);

        scene.ReplaceTransitions(
            [
                .. transitions.Select(transition => (
                    targets.GetValueOrDefault(transition.TargetId)
                    ?? throw new ReferenceNotFoundException("The next scene was not found."),
                    transition.Condition)),
            ],
            targets.Values,
            now);
    }
}
