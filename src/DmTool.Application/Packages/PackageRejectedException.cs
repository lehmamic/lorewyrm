namespace DmTool.Application.Packages;

public sealed class PackageRejectedException(IReadOnlyList<string> problems)
    : Exception($"The package was rejected, nothing was written: {string.Join("; ", problems)}.")
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
