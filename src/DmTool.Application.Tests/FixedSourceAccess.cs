using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Tests;

internal sealed class FixedSourceAccess : ICompendiumSourceAccess
{
    public HashSet<string> UnlockedBooks { get; } = new(StringComparer.Ordinal);

    public Task<SourceAccess> GetAsync(CancellationToken cancellationToken) => Task.FromResult(new SourceAccess(UnlockedBooks));
}
