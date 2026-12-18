namespace DmTool.Application.Abstractions.Compendium;

public interface IContentPackArchiveReader
{
    Task<ContentPackBundle> ReadAsync(Stream archive, CancellationToken cancellationToken);
}
