using System.Text.Json;
using System.Text.Json.Serialization;
using DmTool.Application.Authorization;
using DmTool.Application.Packages;
using DmTool.Application.Packages.Commands.UploadPackage;
using Mediator;
using Microsoft.AspNetCore.Mvc;

namespace DmTool.Server.Packages;

internal static class PackageEndpoints
{
    public const string Prefix = "/admin";
    public const string ArchiveContentType = "application/zip";
    public const long MaxArchiveBytes = 90L * 1024 * 1024;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public static IEndpointRouteBuilder MapPackages(this IEndpointRouteBuilder app)
    {
        app.MapPost($"{Prefix}/packages", UploadPackageAsync)
            .WithMetadata(new RequestSizeLimitAttribute(MaxArchiveBytes))
            .RequireAuthorization();
        app.MapPost($"{Prefix}/content-packs", UploadContentPackAsync)
            .WithMetadata(new RequestSizeLimitAttribute(MaxArchiveBytes))
            .RequireAuthorization();

        return app;
    }

    private static Task<IResult> UploadPackageAsync(
        HttpRequest request, IMediator mediator, IHostApplicationLifetime lifetime, bool dryRun = false) =>
        UploadAsync(
            request, mediator, lifetime, new UploadPackageCommand(request.Body, dryRun), response => Results.Json(response, Json));

    private static Task<IResult> UploadContentPackAsync(
        HttpRequest request, IMediator mediator, IHostApplicationLifetime lifetime, bool dryRun = false) =>
        UploadAsync(
            request,
            mediator,
            lifetime,
            new UploadPackageCommand(request.Body, dryRun, ContentPacksOnly: true),
            response => Results.Json(response.Details.ContentPacks[0], Json));

    private static async Task<IResult> UploadAsync(
        HttpRequest request,
        IMediator mediator,
        IHostApplicationLifetime lifetime,
        UploadPackageCommand command,
        Func<UploadPackageResponse, IResult> answer)
    {
        if (!string.Equals(request.ContentType, ArchiveContentType, StringComparison.OrdinalIgnoreCase))
        {
            return Results.Problem($"Send the package as {ArchiveContentType}.", statusCode: StatusCodes.Status415UnsupportedMediaType);
        }

        using var stoppingOrAborted = CancellationTokenSource.CreateLinkedTokenSource(
            lifetime.ApplicationStopping, request.HttpContext.RequestAborted);
        try
        {
            // Only a dry run stops with the request: an import goes on when a proxy gives up on the long request.
            return answer(await mediator.Send(
                command, command.DryRun ? stoppingOrAborted.Token : lifetime.ApplicationStopping));
        }
        catch (AccessDeniedException exception)
        {
            return Results.Problem(exception.Message, statusCode: StatusCodes.Status403Forbidden);
        }
        catch (PackageRejectedException exception)
        {
            return Refused(
                "The package was rejected, nothing was written.", StatusCodes.Status422UnprocessableEntity, exception.Problems);
        }
        catch (PackageConflictException exception)
        {
            return Refused(
                "The server has this version with other content, nothing was written.", StatusCodes.Status409Conflict, exception.Problems);
        }
        catch (BadHttpRequestException exception)
        {
            return Results.Problem(exception.Message, statusCode: exception.StatusCode);
        }
    }

    private static IResult Refused(string detail, int status, IReadOnlyList<string> problems) =>
        Results.Problem(detail, statusCode: status, extensions: new Dictionary<string, object?> { ["problems"] = problems });
}
