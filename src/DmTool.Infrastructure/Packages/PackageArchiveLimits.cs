namespace DmTool.Infrastructure.Packages;

internal sealed record PackageArchiveLimits
{
    public int MaxEntries { get; init; } = 5_000;

    public long MaxUnpackedBytes { get; init; } = 256L * 1024 * 1024;
}
