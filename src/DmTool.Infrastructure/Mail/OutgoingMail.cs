using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace DmTool.Infrastructure.Mail;

internal sealed class OutgoingMail
{
    [BsonId]
    [BsonGuidRepresentation(GuidRepresentation.Standard)]
    public Guid Id { get; init; }

    public required string To { get; init; }

    public required string Subject { get; init; }

    public required string Body { get; init; }

    public DateTime CreatedAt { get; init; }

    public int Attempts { get; set; }

    public DateTime NextAttemptAt { get; set; }
}
