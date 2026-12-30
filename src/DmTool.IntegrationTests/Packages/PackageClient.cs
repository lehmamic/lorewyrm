using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using DmTool.Testing;

namespace DmTool.IntegrationTests.Packages;

internal static class PackageClient
{
    public static async Task<(HttpStatusCode Status, JsonElement Body)> UploadPackageAsync(
        this HttpClient client, byte[] archive, string query = "", string contentType = "application/zip", string path = "/admin/packages")
    {
        var token = TestContext.Current.CancellationToken;
        using var content = new ByteArrayContent(archive);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        using var response = await client.PostAsync($"{path}{query}", content, token);
        var text = await response.Content.ReadAsStringAsync(token);

        return (response.StatusCode, text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone());
    }

    public static async Task InstallFolderAsync(this ApiFactory factory, string folder, params string[] files)
    {
        var token = TestContext.Current.CancellationToken;
        var contents = new List<(string, byte[])>();
        foreach (var file in files)
        {
            contents.Add((file, await File.ReadAllBytesAsync(Path.Combine(folder, file), token)));
        }

        using var administrator = factory.CreateAdministratorClient();
        var (status, body) = await administrator.UploadPackageAsync(ContentPackArchive.Of([.. contents]));
        Assert.True(status == HttpStatusCode.OK, body.ToString());
    }
}
