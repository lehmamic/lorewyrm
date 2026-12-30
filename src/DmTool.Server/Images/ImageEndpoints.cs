using DmTool.Application.Authorization;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using Mediator;
using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Images;

internal static class ImageEndpoints
{
    public const string Prefix = "/images";

    private const string Immutable = "private, max-age=31536000, immutable";
    private const string CheckedOnEveryUse = "private, no-cache";

    public static IEndpointRouteBuilder MapImages(this IEndpointRouteBuilder app)
    {
        app.MapGet($"{Prefix}/{{id:guid}}", GetImageAsync).RequireAuthorization();

        return app;
    }

    public static string UrlOf(Guid image, CampaignId? campaign) =>
        campaign is { } id ? $"{Prefix}/{image}?campaignId={id}" : $"{Prefix}/{image}";

    private static async Task<IResult> GetImageAsync(
        Guid id, Guid? campaignId, IMediator mediator, HttpContext context, CancellationToken cancellationToken)
    {
        if (id == Guid.Empty || campaignId == Guid.Empty)
        {
            return Results.NotFound();
        }

        try
        {
            CampaignId? campaign = campaignId is { } value ? CampaignId.From(value) : null;
            var tag = new EntityTagHeaderValue($"\"{id:N}\"");
            var hasIt = context.Request.GetTypedHeaders().IfNoneMatch.Any(
                known => known.Equals(EntityTagHeaderValue.Any) || known.Compare(tag, useStrongComparison: false));
            var image = await mediator.Send(new GetImageQuery(ImageId.From(id), campaign, hasIt), cancellationToken);
            context.Response.Headers[HeaderNames.CacheControl] = image.NeedsLicense ? CheckedOnEveryUse : Immutable;
            context.Response.Headers[HeaderNames.XContentTypeOptions] = "nosniff";

            if (image.Data is null)
            {
                context.Response.GetTypedHeaders().ETag = tag;
                return Results.StatusCode(StatusCodes.Status304NotModified);
            }

            return Results.File(image.Data, image.ContentType, entityTag: tag);
        }
        catch (ResourceNotFoundException)
        {
            return Results.NotFound();
        }
    }
}
