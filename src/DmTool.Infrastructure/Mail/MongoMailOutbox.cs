using DmTool.Application.Abstractions.Mail;
using MongoDB.Driver;
using NodaTime;

namespace DmTool.Infrastructure.Mail;

internal sealed class MongoMailOutbox(IMongoDatabase database, IClock clock) : IMailOutbox
{
    public const string CollectionName = "outgoingMails";

    public async Task EnqueueAsync(MailMessage message, CancellationToken cancellationToken)
    {
        var now = clock.GetCurrentInstant().ToDateTimeUtc();

        await database.GetCollection<OutgoingMail>(CollectionName).InsertOneAsync(
            new OutgoingMail
            {
                Id = Guid.CreateVersion7(),
                To = message.To,
                Subject = message.Subject,
                Body = message.Body,
                CreatedAt = now,
                NextAttemptAt = now,
            },
            cancellationToken: cancellationToken);
    }
}
