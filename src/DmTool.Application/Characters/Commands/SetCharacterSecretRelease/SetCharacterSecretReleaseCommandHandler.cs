using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;

namespace DmTool.Application.Characters.Commands.SetCharacterSecretRelease;

public sealed class SetCharacterSecretReleaseCommandHandler(CharacterSecrets secrets, IAuthorizationPolicy policy)
    : ICommandHandler<SetCharacterSecretReleaseCommand, CharacterSecretResponse>
{
    public async ValueTask<CharacterSecretResponse> Handle(
        SetCharacterSecretReleaseCommand command, CancellationToken cancellationToken) =>
        command.IsReleased
            ? await secrets.ReleaseAsync(command.SecretId, policy, cancellationToken)
            : await secrets.WithdrawAsync(command.SecretId, policy, cancellationToken);
}
