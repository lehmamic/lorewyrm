using DmTool.Application.Authorization;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Domain.Images;
using Mediator;
using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Images;

internal static class ImageEndpoints
{
    public const string Prefix = "/images";

    public static IEndpointRouteBuilder MapImages(this IEndpointRouteBuilder app)
    {
        app.MapGet($"{Prefix}/{{id:guid}}", GetImageAsync).RequireAuthorization();

        return app;
    }

    private static async Task<IResult> GetImageAsync(
        Guid id, IMediator mediator, HttpContext context, CancellationToken cancellationToken)
    {
        if (id == Guid.Empty)
        {
            return Results.NotFound();
        }

        try
        {
            var image = await mediator.Send(new GetImageQuery(ImageId.From(id)), cancellationToken);
            context.Response.Headers[HeaderNames.CacheControl] = "private, max-age=31536000, immutable";
            context.Response.Headers[HeaderNames.XContentTypeOptions] = "nosniff";

            return Results.File(image.Data, image.ContentType);
        }
        catch (ResourceNotFoundException)
        {
            return Results.NotFound();
        }
    }
}
