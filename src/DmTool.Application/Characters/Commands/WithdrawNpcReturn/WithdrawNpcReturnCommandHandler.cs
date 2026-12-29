using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.WithdrawNpcReturn;

public sealed class WithdrawNpcReturnCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<WithdrawNpcReturnCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(WithdrawNpcReturnCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        var campaign = await access.AuthorizeEditAsync(character, policy, cancellationToken)
                       ?? throw new InvalidInputException("The character does not play in a campaign.");
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        character.WithdrawNpcReturn(clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
