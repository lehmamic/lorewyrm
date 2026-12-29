using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.AssignCharacter;

public sealed class AssignCharacterCommandHandler(
    ICampaignRepository campaigns,
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterSecrets secrets,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<AssignCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(AssignCharacterCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);
        if (!access.IsOwner(character))
        {
            throw new AccessDeniedException("Only the player of a character assigns it to a campaign.");
        }

        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        var before = character.OpenAssignment;
        character.AssignTo(
            campaign.Id, campaign.RuleSystemId, campaign.RuleSystemMajor, clock.GetCurrentInstant());
        if (character.OpenAssignment != before)
        {
            await secrets.EndReleasesAsync(character.Id, cancellationToken);
        }

        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
