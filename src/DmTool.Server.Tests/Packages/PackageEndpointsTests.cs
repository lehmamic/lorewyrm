using DmTool.Application.Packages.Commands.UploadPackage;
using DmTool.Server.Packages;
using Mediator;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using NSubstitute;

namespace DmTool.Server.Tests.Packages;

public sealed class PackageEndpointsTests
{
    [Theory]
    [InlineData("/admin/packages", "?dryRun=true", true)]
    [InlineData("/admin/packages", "", false)]
    [InlineData("/admin/content-packs", "?dryRun=true", true)]
    [InlineData("/admin/content-packs", "", false)]
    public async Task OnlyADryRunStopsWhenTheRequestIsAborted(string path, string query, bool stops)
    {
        using var aborted = new CancellationTokenSource();

        Assert.Equal(stops, await IsStoppedAsync(path, query, aborted.Token, _ => aborted.Cancel()));
    }

    [Theory]
    [InlineData("?dryRun=true")]
    [InlineData("")]
    public async Task EveryUploadStopsWithTheServer(string query) =>
        Assert.True(await IsStoppedAsync(
            "/admin/packages", query, CancellationToken.None, lifetime => lifetime.StopApplication()));

    private static async Task<bool> IsStoppedAsync(
        string path, string query, CancellationToken aborted, Action<IHostApplicationLifetime> interrupt)
    {
        var mediator = Substitute.For<IMediator>();
        var builder = WebApplication.CreateSlimBuilder();
        builder.Services.AddSingleton(mediator);
        await using var app = builder.Build();
        app.MapPackages();

        var isStopped = false;
        mediator.Send(Arg.Any<UploadPackageCommand>(), Arg.Any<CancellationToken>())
            .Returns<UploadPackageResponse>(call =>
            {
                interrupt(app.Lifetime);
                isStopped = call.Arg<CancellationToken>().IsCancellationRequested;
                throw new BadHttpRequestException("Enough.");
            });

        var context = new DefaultHttpContext { RequestServices = app.Services, RequestAborted = aborted };
        context.Request.Method = HttpMethods.Post;
        context.Request.ContentType = PackageEndpoints.ArchiveContentType;
        context.Request.QueryString = new QueryString(query);
        await Endpoint(app, path).RequestDelegate!(context);

        Assert.Equal(StatusCodes.Status400BadRequest, context.Response.StatusCode);
        return isStopped;
    }

    private static RouteEndpoint Endpoint(IEndpointRouteBuilder app, string path) =>
        app.DataSources.SelectMany(source => source.Endpoints).OfType<RouteEndpoint>()
            .Single(endpoint => endpoint.RoutePattern.RawText == path);
}
