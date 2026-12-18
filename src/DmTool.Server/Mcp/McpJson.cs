using System.Text.Json;
using System.Text.Json.Serialization;
using ModelContextProtocol;

namespace DmTool.Server.Mcp;

internal static class McpJson
{
    public static readonly JsonSerializerOptions Options = new(McpJsonUtilities.DefaultOptions)
    {
        Converters =
        {
            new JsonStringEnumConverter(allowIntegerValues: false),
            new InstantJsonConverter(),
            new LocalTimeJsonConverter(),
            new LocalDateTimeJsonConverter(),
        },
    };
}
