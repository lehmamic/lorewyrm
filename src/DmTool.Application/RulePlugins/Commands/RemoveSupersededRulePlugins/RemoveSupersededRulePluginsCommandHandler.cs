using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.StudioReleases;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using Mediator;

namespace DmTool.Application.RulePlugins.Commands.RemoveSupersededRulePlugins;

[AllowWithoutResourceAuthorization("Runs in the background and without a user; it deletes only versions that a higher one replaced.")]
public sealed class RemoveSupersededRulePluginsCommandHandler(
    IStudioReleaseSource releases,
    IPublishedStudioRepository studios,
    SupersededRulePlugins superseded,
    ContentPackWriteLock writeLock)
    : ICommandHandler<RemoveSupersededRulePluginsCommand>
{
    public async ValueTask<Unit> Handle(RemoveSupersededRulePluginsCommand command, CancellationToken cancellationToken)
    {
        // Before every removal, because a deleted version does not come back for a Studio published since
        await RefreshStudioAsync(cancellationToken);

        using var held = await writeLock.AcquireAsync(cancellationToken);
        await superseded.RemoveAsync(cancellationToken);

        return Unit.Value;
    }

    private async Task RefreshStudioAsync(CancellationToken cancellationToken)
    {
        if (await releases.FindNewestAsync(cancellationToken) is not { } newest)
        {
            return;
        }

        var isKnown = newest.Compatibility is null
            && (await studios.FindAsync(cancellationToken))?.Version == newest.Version;
        if (!isKnown)
        {
            await studios.SaveAsync(newest, cancellationToken);
        }
    }
}
