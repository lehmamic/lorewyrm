using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.TransferCharacter;

public sealed record TransferCharacterCommand(CharacterId CharacterId, CampaignId CampaignId) : ICommand<CharacterResponse>;
