namespace DmTool.Testing;

public sealed record SampleContentPack(string Pack, IReadOnlyDictionary<string, byte[]> Images)
{
    public const string Dnd = "dnd-2024-sample";
    public const string Mausritter = "mausritter-sample";

    public static string Folder => Path.Combine(RepositoryRoot(), "src", "packages", "system-api", "fixtures", "content-packs");

    public static SampleContentPack Load(string name)
    {
        var directory = Path.Combine(Folder, name);
        var images = Path.Combine(directory, "images");

        return new SampleContentPack(
            File.ReadAllText(Path.Combine(directory, "pack.json")),
            Directory.Exists(images)
                ? Directory.EnumerateFiles(images).ToDictionary(Path.GetFileName, File.ReadAllBytes, StringComparer.Ordinal)!
                : new Dictionary<string, byte[]>(StringComparer.Ordinal));
    }

    private static string RepositoryRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "src", "DmTool.slnx")))
            {
                return directory.FullName;
            }
        }

        throw new InvalidOperationException("The repository root (with src/DmTool.slnx) is not above the test output.");
    }
}
