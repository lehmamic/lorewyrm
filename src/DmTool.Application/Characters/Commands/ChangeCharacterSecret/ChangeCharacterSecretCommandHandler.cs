using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterSecret;

public sealed class ChangeCharacterSecretCommandHandler(CharacterSecrets secrets, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeCharacterSecretCommand, CharacterSecretResponse>
{
    public async ValueTask<CharacterSecretResponse> Handle(
        ChangeCharacterSecretCommand command, CancellationToken cancellationToken) =>
        await secrets.ChangeAsync(command.SecretId, command.Content, policy, cancellationToken);
}
