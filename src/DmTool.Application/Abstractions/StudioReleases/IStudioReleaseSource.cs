using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Abstractions.StudioReleases;

public interface IStudioReleaseSource
{
    // Null when the newest stable release cannot be read now
    Task<PublishedStudio?> FindNewestAsync(CancellationToken cancellationToken);
}
