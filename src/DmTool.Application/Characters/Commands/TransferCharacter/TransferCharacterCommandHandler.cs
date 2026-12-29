using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.TransferCharacter;

public sealed class TransferCharacterCommandHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterAccess access,
    CharacterSecrets secrets,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<TransferCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(TransferCharacterCommand command, CancellationToken cancellationToken)
    {
        var (character, _) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);

        var target = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(
            target.Members, access.IsOwner(character) ? CampaignPermission.View : CampaignPermission.EditContent);
        target.EnsureMember(character.OwnerId);

        var copy = character.TransferTo(
            target.Id, target.RuleSystemId, target.RuleSystemMajor, clock.GetCurrentInstant());
        if (access.IsOwner(character))
        {
            await secrets.CopyOwnAsync(character, copy.Id, policy, cancellationToken);
        }

        await characters.AddAsync(copy, cancellationToken);

        return await responses.CreateAsync(copy, cancellationToken);
    }
}
