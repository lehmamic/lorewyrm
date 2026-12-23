namespace DmTool.Application.Abstractions.Packages;

public interface IPackageArchiveReader
{
    Task<PackageContent> ReadAsync(Stream archive, CancellationToken cancellationToken);
}
