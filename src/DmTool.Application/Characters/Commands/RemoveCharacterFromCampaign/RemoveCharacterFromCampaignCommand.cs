using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.RemoveCharacterFromCampaign;

public sealed record RemoveCharacterFromCampaignCommand(CharacterId CharacterId) : ICommand<CharacterResponse>;
