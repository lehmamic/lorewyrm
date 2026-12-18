using System.Text.Json;
using System.Text.Json.Serialization;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Commands.UploadContentPack;
using Mediator;
using Microsoft.AspNetCore.Mvc;

namespace DmTool.Server.Compendium;

internal static class ContentPackEndpoints
{
    public const string Prefix = "/admin";
    public const string ArchiveContentType = "application/zip";
    public const long MaxArchiveBytes = 90L * 1024 * 1024;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public static IEndpointRouteBuilder MapContentPacks(this IEndpointRouteBuilder app)
    {
        app.MapPost($"{Prefix}/content-packs", UploadAsync)
            .WithMetadata(new RequestSizeLimitAttribute(MaxArchiveBytes))
            .RequireAuthorization();

        return app;
    }

    private static async Task<IResult> UploadAsync(
        HttpRequest request, IMediator mediator, IHostApplicationLifetime lifetime)
    {
        if (!string.Equals(request.ContentType, ArchiveContentType, StringComparison.OrdinalIgnoreCase))
        {
            return Results.Problem($"Send the content pack as {ArchiveContentType}.", statusCode: StatusCodes.Status415UnsupportedMediaType);
        }

        try
        {
            // Not RequestAborted: an import goes on when a proxy gives up on the long request.
            var result = await mediator.Send(new UploadContentPackCommand(request.Body), lifetime.ApplicationStopping);
            return Results.Json(result, Json);
        }
        catch (AccessDeniedException exception)
        {
            return Results.Problem(exception.Message, statusCode: StatusCodes.Status403Forbidden);
        }
        catch (ContentPackRejectedException exception)
        {
            return Results.Problem(
                "The content pack was rejected, nothing was imported.",
                statusCode: StatusCodes.Status422UnprocessableEntity,
                extensions: new Dictionary<string, object?> { ["problems"] = exception.Problems });
        }
        catch (BadHttpRequestException exception)
        {
            return Results.Problem(exception.Message, statusCode: exception.StatusCode);
        }
    }
}
