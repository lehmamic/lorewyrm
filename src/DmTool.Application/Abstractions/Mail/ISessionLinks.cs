using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Abstractions.Mail;

public interface ISessionLinks
{
    ValueTask<string> ToSessionAsync(CampaignId campaign, SessionId session, CancellationToken cancellationToken);

    ValueTask<string> ToSessionsAsync(CampaignId campaign, CancellationToken cancellationToken);
}
