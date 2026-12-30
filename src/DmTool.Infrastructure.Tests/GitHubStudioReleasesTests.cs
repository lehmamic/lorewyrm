using System.Net;
using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.StudioReleases;
using Microsoft.Extensions.Logging.Abstractions;

namespace DmTool.Infrastructure.Tests;

public sealed class GitHubStudioReleasesTests
{
    private const string NewestUrl = "https://releases.example/latest";
    private const string FileUrl = "https://releases.example/file";

    private readonly Answers _answers = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task ReadsThePluginApisOfTheNewestStudio()
    {
        HasRelease("v0.12.0", withFile: true);
        _answers.ByUrl[FileUrl] = """{"pluginApis":["1.60","2.3"]}""";

        var studio = await FindAsync();

        Assert.Equal("0.12.0", studio!.Version);
        Assert.Equal([ApiVersion.From("1.60"), ApiVersion.From("2.3")], studio.PluginApis);
    }

    [Theory]
    [InlineData("v0.10.0", true)]
    [InlineData("v0.12.0", false)]
    public async Task OnlyAKnownOldStudioHasApisWithoutTheFile(string tag, bool isKnown)
    {
        HasRelease(tag, withFile: false);

        var studio = await FindAsync();

        Assert.Equal((tag[1..], isKnown), (studio!.Version, studio.Compatibility is not null));
    }

    [Theory]
    [InlineData("""{"pluginApis":["1.60","next"]}""")]
    [InlineData("""{"pluginApis":[]}""")]
    [InlineData("""{"pluginApis":[null]}""")]
    [InlineData("""{"apis":["1.60"]}""")]
    [InlineData("null")]
    [InlineData("<html>")]
    public async Task AFileThatIsNotUnderstoodMeansThatTheApisAreUnknown(string content)
    {
        HasRelease("v0.12.0", withFile: true);
        _answers.ByUrl[FileUrl] = content;

        Assert.Null((await FindAsync())!.Compatibility);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("<html>")]
    [InlineData("""{"message":"API rate limit exceeded"}""")]
    public async Task ReturnsNothingWhenGitHubDoesNotAnswer(string? answer)
    {
        if (answer is not null)
        {
            _answers.ByUrl[NewestUrl] = answer;
        }

        Assert.Null(await FindAsync());
    }

    [Fact]
    public async Task ANewStudioWhoseFileCannotBeFetchedIsKnownWithoutItsApis()
    {
        HasRelease("v0.12.0", withFile: true);

        var studio = await FindAsync();

        Assert.Equal(("0.12.0", null), (studio!.Version, studio.Compatibility));
    }

    [Fact]
    public async Task AsksNobodyWithoutAnAddress()
    {
        Assert.Null(await FindAsync(url: ""));
        Assert.Equal(0, _answers.Requests);
    }

    private void HasRelease(string tag, bool withFile) =>
        _answers.ByUrl[NewestUrl] = $$"""
            {"tag_name":"{{tag}}","assets":[{"name":"latest-mac.yml","browser_download_url":"https://releases.example/other"}
            {{(withFile ? $$""",{"name":"{{GitHubStudioReleases.FileName}}","browser_download_url":"{{FileUrl}}"}""" : "")}}]}
            """;

    private async Task<PublishedStudio?> FindAsync(string url = NewestUrl)
    {
        using var releases = new GitHubStudioReleases(
            new StudioReleaseOptions { NewestUrl = url }, _answers, NullLogger<GitHubStudioReleases>.Instance);
        return await releases.FindNewestAsync(Token);
    }

    private sealed class Answers : HttpMessageHandler
    {
        public Dictionary<string, string> ByUrl { get; } = [];

        public int Requests { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Requests++;
            return Task.FromResult(ByUrl.TryGetValue(request.RequestUri!.ToString(), out var body)
                ? new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body) }
                : new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
        }
    }
}
