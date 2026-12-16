using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;
using NodaTime;
using NodaTime.Text;

namespace DmTool.Infrastructure.Persistence.Serialization;

internal sealed class LocalTimeSerializer : SerializerBase<LocalTime>
{
    private static readonly LocalTimePattern Pattern = LocalTimePattern.ExtendedIso;

    public override LocalTime Deserialize(BsonDeserializationContext context, BsonDeserializationArgs args) =>
        Pattern.Parse(context.Reader.ReadString()).Value;

    public override void Serialize(BsonSerializationContext context, BsonSerializationArgs args, LocalTime value) =>
        context.Writer.WriteString(Pattern.Format(value));
}
