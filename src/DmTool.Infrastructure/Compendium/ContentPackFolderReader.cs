using DmTool.Application.Abstractions.Compendium;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.Compendium;

internal sealed partial class ContentPackFolderReader(CompendiumOptions options, ILogger<ContentPackFolderReader> logger)
    : IContentPackSource
{
    public async Task<IReadOnlyList<ContentPackBundle>> ListAsync(CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(options.PackPath))
        {
            return [];
        }

        if (!Directory.Exists(options.PackPath))
        {
            LogMissingFolder(options.PackPath);
            return [];
        }

        return await ContentPackFolders.ReadAsync(options.PackPath, cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The content pack folder {Path} does not exist; no compendium is imported.")]
    private partial void LogMissingFolder(string path);
}
