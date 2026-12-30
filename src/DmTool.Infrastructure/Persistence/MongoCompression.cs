using MongoDB.Driver;
using MongoDB.Driver.Core.Compression;
using MongoDB.Driver.Core.Configuration;

namespace DmTool.Infrastructure.Persistence;

internal static class MongoCompression
{
    // The driver sends and receives uncompressed when none is set
    public static void Use(MongoClientSettings settings) =>
        settings.Compressors = [new CompressorConfiguration(CompressorType.ZStandard), new CompressorConfiguration(CompressorType.Zlib)];
}
