using DmTool.Application.Images.Commands.UploadImage;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Images;

[MutationType]
internal static partial class ImageMutations
{
    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "imageId")]
    public static async Task<string> UploadImageAsync(
        string contentType,
        [GraphQLType<NonNullType<Base64StringType>>] byte[] data,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        (await mediator.Send(new UploadImageCommand(contentType, data), cancellationToken)).Id.ToString();
}
