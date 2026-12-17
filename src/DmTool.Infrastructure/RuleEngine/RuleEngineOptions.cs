namespace DmTool.Infrastructure.RuleEngine;

internal sealed class RuleEngineOptions
{
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(1);

    public int MaxStatements { get; init; } = 5_000_000;

    public long MemoryLimitBytes { get; init; } = 32 * 1024 * 1024;

    public int MaxRecursionDepth { get; init; } = 256;

    public IReadOnlyDictionary<int, string> ShimsByApiMajor { get; init; } =
        new Dictionary<int, string> { [1] = "shim-v1.js", [2] = "shim-v2.js" };
}
