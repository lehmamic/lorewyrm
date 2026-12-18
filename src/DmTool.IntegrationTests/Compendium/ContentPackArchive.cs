using System.IO.Compression;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Compendium;

internal static class ContentPackArchive
{
    public static byte[] Of(SampleContentPack sample) =>
        Of([("pack.json", System.Text.Encoding.UTF8.GetBytes(sample.Pack)), .. sample.Images.Select(image => ($"images/{image.Key}", image.Value))]);

    public static byte[] Of(params (string Name, byte[] Data)[] files)
    {
        using var archive = new MemoryStream();
        using (var zip = new ZipArchive(archive, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (name, data) in files)
            {
                using var entry = zip.CreateEntry(name).Open();
                entry.Write(data);
            }
        }

        return archive.ToArray();
    }
}
