using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.DeleteCharacterSecret;

public sealed class DeleteCharacterSecretCommandHandler(CharacterSecrets secrets, IAuthorizationPolicy policy)
    : ICommandHandler<DeleteCharacterSecretCommand, CharacterSecretId>
{
    public async ValueTask<CharacterSecretId> Handle(
        DeleteCharacterSecretCommand command, CancellationToken cancellationToken)
    {
        await secrets.DeleteAsync(command.SecretId, policy, cancellationToken);

        return command.SecretId;
    }
}
