using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.AssignCharacter;

public sealed record AssignCharacterCommand(CharacterId CharacterId, CampaignId CampaignId) : ICommand<CharacterResponse>;
