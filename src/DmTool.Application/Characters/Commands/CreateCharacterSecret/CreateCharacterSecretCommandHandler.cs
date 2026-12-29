using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;

namespace DmTool.Application.Characters.Commands.CreateCharacterSecret;

public sealed class CreateCharacterSecretCommandHandler(CharacterSecrets secrets, IAuthorizationPolicy policy)
    : ICommandHandler<CreateCharacterSecretCommand, CharacterSecretResponse>
{
    public async ValueTask<CharacterSecretResponse> Handle(
        CreateCharacterSecretCommand command, CancellationToken cancellationToken) =>
        await secrets.CreateAsync(command.CharacterId, command.Content, policy, cancellationToken);
}
