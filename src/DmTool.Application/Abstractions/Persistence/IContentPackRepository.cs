using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Persistence;

public interface IContentPackRepository
{
    Task<ContentPack?> FindByIdAsync(ContentPackId id, CancellationToken cancellationToken);

    Task SaveAsync(ContentPack pack, CancellationToken cancellationToken);
}
