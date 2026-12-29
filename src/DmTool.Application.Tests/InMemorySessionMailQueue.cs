using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Tests;

internal sealed class InMemorySessionMailQueue(IClock clock) : ISessionMailQueue
{
    private readonly Dictionary<(SessionId Session, UserId Recipient), (PendingSessionMail Mail, Instant DueAt)> _mails = [];

    public IEnumerable<UserId> Recipients => _mails.Keys.Select(key => key.Recipient);

    public bool IsBroken { get; set; }

    public Task AddAsync(
        SessionId session,
        IReadOnlyCollection<UserId> recipients,
        SessionSnapshot before,
        Instant dueAt,
        CancellationToken cancellationToken)
    {
        EnsureWorks();

        foreach (var recipient in recipients)
        {
            var first = _mails.TryGetValue((session, recipient), out var known) ? known.Mail.Before : before;
            _mails[(session, recipient)] = (new PendingSessionMail(session, recipient, first, Guid.NewGuid()), dueAt);
        }

        return Task.CompletedTask;
    }

    public Task PostponeAsync(SessionId session, Instant dueAt, CancellationToken cancellationToken)
    {
        EnsureWorks();

        foreach (var key in _mails.Keys.Where(key => key.Session == session).ToArray())
        {
            _mails[key] = (_mails[key].Mail with { Revision = Guid.NewGuid() }, dueAt);
        }

        return Task.CompletedTask;
    }

    public Task RemoveAsync(SessionId session, UserId recipient, CancellationToken cancellationToken)
    {
        EnsureWorks();
        _mails.Remove((session, recipient));

        return Task.CompletedTask;
    }

    public Task<PendingSessionMail?> ClaimDueAsync(Duration lease, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant();
        var due = _mails.Where(entry => entry.Value.DueAt <= now).OrderBy(entry => entry.Value.DueAt).Take(1).ToArray();

        if (due is not [var (key, (mail, _))])
        {
            return Task.FromResult<PendingSessionMail?>(null);
        }

        _mails[key] = (mail, now + lease);
        return Task.FromResult<PendingSessionMail?>(mail);
    }

    public Task SettleAsync(PendingSessionMail claimed, SessionSnapshot announced, CancellationToken cancellationToken)
    {
        var key = (claimed.SessionId, claimed.RecipientId);

        if (_mails.TryGetValue(key, out var stored))
        {
            if (stored.Mail.Revision == claimed.Revision)
            {
                _mails.Remove(key);
            }
            else
            {
                _mails[key] = (stored.Mail with { Before = announced }, stored.DueAt);
            }
        }

        return Task.CompletedTask;
    }

    private void EnsureWorks()
    {
        if (IsBroken)
        {
            throw new InvalidOperationException("The queue is down.");
        }
    }
}
