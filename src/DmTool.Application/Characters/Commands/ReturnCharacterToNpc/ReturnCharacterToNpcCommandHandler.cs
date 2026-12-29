using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ReturnCharacterToNpc;

public sealed class ReturnCharacterToNpcCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    NpcReturn npcReturn,
    CharacterResponses responses,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ReturnCharacterToNpcCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(ReturnCharacterToNpcCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(character, policy, cancellationToken)
                       ?? throw new InvalidInputException("The character does not play in a campaign.");
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var now = clock.GetCurrentInstant();
        await npcReturn.SaveAsync(character, () => character.ReturnToNpc(currentUser.Id, now), now, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
