using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Encounters.Commands.CreateEncounter;

public sealed record CreateEncounterCommand(CampaignId CampaignId, string Title, ArticleId? SceneId = null, SessionId? SessionId = null) : ICommand<EncounterResponse>;
