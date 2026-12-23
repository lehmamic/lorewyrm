using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.Compendium.Commands.RetireContentPack;

public sealed class RetireContentPackCommandHandler(ContentPackRetirements retirements, IAuthorizationPolicy policy)
    : ICommandHandler<RetireContentPackCommand, ContentPackResponse>
{
    public async ValueTask<ContentPackResponse> Handle(RetireContentPackCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();

        return await retirements.RetireAsync(command.PackId, command.Locale, cancellationToken);
    }
}
