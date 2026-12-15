using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;

namespace DmTool.Infrastructure.Persistence.Serialization;

internal sealed class GuidIdSerializer<TId>(Func<Guid, TId> fromGuid, Func<TId, Guid> toGuid) : SerializerBase<TId>
    where TId : struct
{
    private static readonly GuidSerializer Guids = new(GuidRepresentation.Standard);

    public override TId Deserialize(BsonDeserializationContext context, BsonDeserializationArgs args) =>
        fromGuid(Guids.Deserialize(context, args));

    public override void Serialize(BsonSerializationContext context, BsonSerializationArgs args, TId value) =>
        Guids.Serialize(context, args, toGuid(value));
}
