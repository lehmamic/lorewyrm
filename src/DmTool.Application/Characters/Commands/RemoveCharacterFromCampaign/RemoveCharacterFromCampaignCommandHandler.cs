using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Secrets;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.RemoveCharacterFromCampaign;

public sealed class RemoveCharacterFromCampaignCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterSecrets secrets,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<RemoveCharacterFromCampaignCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(RemoveCharacterFromCampaignCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);

        character.LeaveCampaign(clock.GetCurrentInstant());
        await secrets.EndReleasesAsync(character.Id, cancellationToken);
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
