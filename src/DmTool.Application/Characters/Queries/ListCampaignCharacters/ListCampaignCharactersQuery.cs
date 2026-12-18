using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCampaignCharacters;

public sealed record ListCampaignCharactersQuery(CampaignId CampaignId) : IQuery<IReadOnlyList<CharacterResponse>>;
