namespace DmTool.ArchitectureTests;

internal static class BackendSources
{
    public static readonly string Root = FindRoot();

    public static readonly string[] ProductionProjects =
        ["DmTool.Domain", "DmTool.Application", "DmTool.Infrastructure", "DmTool.Server"];

    public static string[] In(params IEnumerable<string> projects) =>
    [
        .. projects
            .Select(project => Path.Combine(Root, project))
            .SelectMany(directory => Directory.EnumerateFiles(directory, "*.cs", SearchOption.AllDirectories))
            .Where(file => !IsGenerated(file)),
    ];

    public static string[] AllProjects() =>
        [.. Directory.EnumerateDirectories(Root, "DmTool.*").Select(directory => Path.GetFileName(directory))];

    private static bool IsGenerated(string file) =>
        file.Split(Path.DirectorySeparatorChar).Any(part => part is "bin" or "obj");

    private static string FindRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "DmTool.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("DmTool.slnx not found above the test output directory.");
    }
}
