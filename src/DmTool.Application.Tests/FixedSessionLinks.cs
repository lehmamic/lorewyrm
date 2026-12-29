using DmTool.Application.Abstractions.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Tests;

internal sealed class FixedSessionLinks : ISessionLinks
{
    public Func<Task> WhileWriting { get; set; } = () => Task.CompletedTask;

    public async ValueTask<string> ToSessionAsync(
        CampaignId campaign, SessionId session, CancellationToken cancellationToken)
    {
        await WhileWriting();

        return $"/campaigns/c1/sessions/{session.Value}";
    }

    public ValueTask<string> ToSessionsAsync(CampaignId campaign, CancellationToken cancellationToken) =>
        ValueTask.FromResult("/campaigns/c1/sessions");
}
