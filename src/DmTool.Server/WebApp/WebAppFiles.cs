using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.StaticFiles;

namespace DmTool.Server.WebApp;

public static class WebAppFiles
{
    public static StaticFileOptions Options { get; } = new() { OnPrepareResponse = SetCacheControl };

    // Without a header Cloudflare keeps a script for hours, which would hold back an update and the switch-off of sw.js
    private static void SetCacheControl(StaticFileResponseContext context) =>
        context.Context.Response.Headers.CacheControl = context.Context.Request.Path.StartsWithSegments("/assets")
            ? "public, max-age=31536000, immutable"
            : "no-cache";
}
