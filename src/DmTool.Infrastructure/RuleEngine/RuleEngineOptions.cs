namespace DmTool.Infrastructure.RuleEngine;

internal sealed class RuleEngineOptions
{
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(1);

    public int MaxStatements { get; init; } = 5_000_000;

    public long MemoryLimitBytes { get; init; } = 32 * 1024 * 1024;

    public int MaxRecursionDepth { get; init; } = 256;

    public int MaxPreparedPlugins { get; init; } = 64;

    public IReadOnlyDictionary<int, string> AdditionalShims { get; init; } = new Dictionary<int, string>();
}
