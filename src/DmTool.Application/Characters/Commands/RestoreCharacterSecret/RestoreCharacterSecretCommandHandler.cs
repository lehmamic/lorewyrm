using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;

namespace DmTool.Application.Characters.Commands.RestoreCharacterSecret;

public sealed class RestoreCharacterSecretCommandHandler(CharacterSecrets secrets, IAuthorizationPolicy policy)
    : ICommandHandler<RestoreCharacterSecretCommand, CharacterSecretResponse>
{
    public async ValueTask<CharacterSecretResponse> Handle(
        RestoreCharacterSecretCommand command, CancellationToken cancellationToken) =>
        await secrets.RestoreAsync(command.SecretId, policy, cancellationToken);
}
