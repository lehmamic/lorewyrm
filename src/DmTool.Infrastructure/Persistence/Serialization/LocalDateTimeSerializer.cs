using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;
using NodaTime;
using NodaTime.Text;

namespace DmTool.Infrastructure.Persistence.Serialization;

internal sealed class LocalDateTimeSerializer : SerializerBase<LocalDateTime>
{
    private static readonly LocalDateTimePattern Pattern = LocalDateTimePattern.ExtendedIso;

    public override LocalDateTime Deserialize(BsonDeserializationContext context, BsonDeserializationArgs args) =>
        Pattern.Parse(context.Reader.ReadString()).Value;

    public override void Serialize(BsonSerializationContext context, BsonSerializationArgs args, LocalDateTime value) =>
        context.Writer.WriteString(Pattern.Format(value));
}
