namespace DmTool.Infrastructure.Compendium;

internal sealed record ContentPackArchiveLimits
{
    public int MaxEntries { get; init; } = 5_000;

    public long MaxUnpackedBytes { get; init; } = 256L * 1024 * 1024;
}
