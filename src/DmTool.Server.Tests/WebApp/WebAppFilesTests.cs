using DmTool.Server.WebApp;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;

namespace DmTool.Server.Tests.WebApp;

public sealed class WebAppFilesTests
{
    [Theory]
    [InlineData("/assets/index-a1b2.js", "public, max-age=31536000, immutable")]
    [InlineData("/sw.js", "no-cache")]
    [InlineData("/index.html", "no-cache")]
    [InlineData("/manifest.webmanifest", "no-cache")]
    [InlineData("/icon-192.png", "no-cache")]
    [InlineData("/assetsfile.js", "no-cache")]
    public void OnlyFilesWithAHashInTheirNameAreKept(string path, string cacheControl)
    {
        var context = new DefaultHttpContext();
        context.Request.Path = path;

        WebAppFiles.Options.OnPrepareResponse(
            new StaticFileResponseContext(context, new NotFoundFileInfo(path)));

        Assert.Equal(cacheControl, context.Response.Headers.CacheControl);
    }

    [Fact]
    public void TheManifestOfTheWebAppIsServed()
    {
        var types = new FileExtensionContentTypeProvider();

        Assert.True(types.TryGetContentType("manifest.webmanifest", out var type));
        Assert.Equal("application/manifest+json", type);
    }
}
