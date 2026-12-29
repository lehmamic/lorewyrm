using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Characters.Commands.StartCharacter;

public sealed record StartCharacterCommand(CampaignId CampaignId, string? WorkflowId = null) : ICommand<CharacterResponse>;
