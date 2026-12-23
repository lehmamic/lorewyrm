namespace DmTool.Application.Packages;

public sealed class PackageConflictException(IReadOnlyList<string> problems) : Exception(string.Join(" ", problems))
{
    public IReadOnlyList<string> Problems { get; } = problems;
}
