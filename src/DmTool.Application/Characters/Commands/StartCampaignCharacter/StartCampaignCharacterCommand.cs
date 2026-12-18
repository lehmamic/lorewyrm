using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Characters.Commands.StartCampaignCharacter;

public sealed record StartCampaignCharacterCommand(CampaignId CampaignId, UserId? OwnerId) : ICommand<CharacterResponse>;
