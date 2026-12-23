using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

namespace DmTool.IntegrationTests.Packages;

internal static class PackageClient
{
    public static async Task<(HttpStatusCode Status, JsonElement Body)> UploadPackageAsync(
        this HttpClient client, byte[] archive, string query = "", string contentType = "application/zip")
    {
        var token = TestContext.Current.CancellationToken;
        using var content = new ByteArrayContent(archive);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        using var response = await client.PostAsync($"/admin/packages{query}", content, token);
        var text = await response.Content.ReadAsStringAsync(token);

        return (response.StatusCode, text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone());
    }
}
