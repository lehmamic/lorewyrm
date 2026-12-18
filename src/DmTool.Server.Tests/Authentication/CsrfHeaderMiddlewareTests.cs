using DmTool.Server.Authentication;
using Microsoft.AspNetCore.Http;

namespace DmTool.Server.Tests.Authentication;

public sealed class CsrfHeaderMiddlewareTests
{
    private const string Cookie = $"{ApiAuthenticationExtensions.SessionCookieName}=session";

    [Theory]
    [InlineData("/graphql")]
    [InlineData("/admin/content-packs")]
    public async Task RejectsCookieRequestsWithoutTheHeader(string path)
    {
        var (status, passed) = await Invoke(path, ("Cookie", Cookie));

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.False(passed);
    }

    [Theory]
    [InlineData("/admin/content-packs", CsrfHeaderMiddleware.HeaderName, "1")]
    [InlineData("/admin/content-packs", "Authorization", "Bearer token")]
    [InlineData("/images/1", "Accept", "image/png")]
    public async Task LetsOtherRequestsPass(string path, string header, string value)
    {
        var (_, passed) = await Invoke(path, ("Cookie", Cookie), (header, value));

        Assert.True(passed);
    }

    private static async Task<(int Status, bool Passed)> Invoke(string path, params (string Name, string Value)[] headers)
    {
        var context = new DefaultHttpContext();
        context.Request.Path = path;
        foreach (var (name, value) in headers)
        {
            context.Request.Headers[name] = value;
        }

        var passed = false;
        await new CsrfHeaderMiddleware(_ => { passed = true; return Task.CompletedTask; }).InvokeAsync(context);

        return (context.Response.StatusCode, passed);
    }
}
