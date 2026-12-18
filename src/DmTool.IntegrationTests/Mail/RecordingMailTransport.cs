using System.Collections.Concurrent;
using DmTool.Application.Abstractions.Mail;
using DmTool.Infrastructure.Mail;

namespace DmTool.IntegrationTests.Mail;

internal sealed class RecordingMailTransport : IMailTransport
{
    private int _attempts;

    public bool Fail { get; set; }

    public int Attempts => _attempts;

    public ConcurrentQueue<MailMessage> Sent { get; } = [];

    public async Task SendAsync(MailMessage message, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref _attempts);
        await Task.Yield();

        if (Fail)
        {
            throw new IOException("SMTP server unreachable.");
        }

        Sent.Enqueue(message);
    }
}
