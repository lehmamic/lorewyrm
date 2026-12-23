using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Commands.RestoreContentPack;

public sealed class RestoreContentPackCommandHandler(ContentPackRetirements retirements, IAuthorizationPolicy policy)
    : ICommandHandler<RestoreContentPackCommand, ContentPackResponse>
{
    public async ValueTask<ContentPackResponse> Handle(RestoreContentPackCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return await retirements.RestoreAsync(command.PackId, command.Locale, cancellationToken);
    }
}
