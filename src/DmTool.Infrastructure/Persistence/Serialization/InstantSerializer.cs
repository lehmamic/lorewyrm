using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Serialization;

internal sealed class InstantSerializer : SerializerBase<Instant>
{
    public override Instant Deserialize(BsonDeserializationContext context, BsonDeserializationArgs args) =>
        Instant.FromUnixTimeMilliseconds(context.Reader.ReadDateTime());

    public override void Serialize(BsonSerializationContext context, BsonSerializationArgs args, Instant value) =>
        context.Writer.WriteDateTime(value.ToUnixTimeMilliseconds());
}
