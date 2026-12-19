using System.Buffers.Text;
using System.Diagnostics.CodeAnalysis;

namespace DmTool.Server.GraphQL.Ids;

internal sealed class GuidIdNodeIdValueSerializer<TId>(Func<TId, Guid> toGuid, Func<Guid, TId> fromGuid)
    : INodeIdValueSerializer
    where TId : struct
{
    public bool IsSupported(Type type) => type == typeof(TId) || type == typeof(TId?);

    public NodeIdFormatterResult Format(Span<byte> buffer, object value, out int written)
    {
        if (value is not TId id)
        {
            written = 0;
            return NodeIdFormatterResult.InvalidValue;
        }

        return Utf8Formatter.TryFormat(toGuid(id), buffer, out written, 'N')
            ? NodeIdFormatterResult.Success
            : NodeIdFormatterResult.BufferTooSmall;
    }

    public bool TryParse(ReadOnlySpan<byte> buffer, [NotNullWhen(true)] out object? value)
    {
        if (Utf8Parser.TryParse(buffer, out Guid guid, out var consumed, 'N')
            && consumed == buffer.Length
            && guid != Guid.Empty)
        {
            value = fromGuid(guid);
            return true;
        }

        value = null;
        return false;
    }
}
