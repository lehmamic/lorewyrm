using DmTool.Domain.Campaigns;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.CreateSession;

public sealed record CreateSessionCommand(CampaignId CampaignId, string Title, LocalDateTime? Date) : ICommand<SessionResponse>;
