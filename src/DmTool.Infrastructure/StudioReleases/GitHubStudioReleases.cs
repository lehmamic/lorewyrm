using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using DmTool.Application.Abstractions.StudioReleases;
using DmTool.Domain.RulePlugins;
using Microsoft.Extensions.Logging;

namespace DmTool.Infrastructure.StudioReleases;

internal sealed partial class GitHubStudioReleases : IStudioReleaseSource, IDisposable
{
    // The workflow release.yml publishes it, see tooling/studio-plugin-apis.ts
    public const string FileName = "studio-plugin-apis.json";

    private const int MaxResponseBytes = 1024 * 1024;

    private readonly StudioReleaseOptions _options;
    private readonly HttpClient _client;
    private readonly ILogger<GitHubStudioReleases> _logger;

    public GitHubStudioReleases(
        StudioReleaseOptions options, HttpMessageHandler handler, ILogger<GitHubStudioReleases> logger)
    {
        _options = options;
        _logger = logger;
        _client = new HttpClient(handler)
        {
            Timeout = TimeSpan.FromSeconds(20),
            MaxResponseContentBufferSize = MaxResponseBytes,
        };
        _client.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("lorewyrm-server", "1.0"));
    }

    public async Task<PublishedStudio?> FindNewestAsync(CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(_options.NewestUrl))
        {
            return null;
        }

        try
        {
            var release = await _client.GetFromJsonAsync<Release>(_options.NewestUrl, cancellationToken);
            if (release?.TagName is not { Length: > 1 } tag)
            {
                throw new JsonException("The release has no tag.");
            }

            var version = tag.TrimStart('v');
            var file = release.Assets?.FirstOrDefault(asset => asset.Name == FileName);
            return file is null
                ? PublishedStudio.WithoutFile(version)
                : new PublishedStudio(version, await ReadApisAsync(file.Url, cancellationToken));
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogNotRead(exception);
            return null;
        }
    }

    public void Dispose() => _client.Dispose();

    // Empty when the file cannot be read, because then it is not known what this newer Studio can run
    private async Task<IReadOnlyList<ApiVersion>> ReadApisAsync(string? url, CancellationToken cancellationToken)
    {
        try
        {
            return Parse(await _client.GetStringAsync(url, cancellationToken));
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            LogNotRead(exception);
            return [];
        }
    }

    private static IReadOnlyList<ApiVersion> Parse(string content)
    {
        try
        {
            var apis = new List<ApiVersion>();
            foreach (var value in JsonSerializer.Deserialize<PluginApis>(content)?.Versions ?? [])
            {
                if (!ApiVersion.TryFrom(value, out var api))
                {
                    return [];
                }

                apis.Add(api);
            }

            return apis;
        }
        catch (JsonException)
        {
            return [];
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The newest release of the Studio or its plugin APIs could not be read.")]
    private partial void LogNotRead(Exception exception);

    private sealed record Release(
        [property: JsonPropertyName("tag_name")] string? TagName,
        [property: JsonPropertyName("assets")] IReadOnlyList<Asset>? Assets);

    private sealed record Asset(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("browser_download_url")] string? Url);

    private sealed record PluginApis([property: JsonPropertyName("pluginApis")] IReadOnlyList<string>? Versions);
}
