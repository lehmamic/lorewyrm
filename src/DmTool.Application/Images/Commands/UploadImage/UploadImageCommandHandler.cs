using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Domain.Images;
using Mediator;
using NodaTime;

namespace DmTool.Application.Images.Commands.UploadImage;

[AllowWithoutResourceAuthorization("Stores an image owned by the caller; reading it is authorized through what uses it.")]
public sealed class UploadImageCommandHandler(IImageStore images, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<UploadImageCommand, ImageResponse>
{
    public async ValueTask<ImageResponse> Handle(UploadImageCommand command, CancellationToken cancellationToken)
    {
        ImageFormat.EnsureValid(command.ContentType, command.Data);

        var image = new StoredImage(
            ImageId.New(), command.ContentType, command.Data, currentUser.Id, clock.GetCurrentInstant());
        await images.SaveAsync(image, cancellationToken);

        return new ImageResponse(image.Id.Value);
    }
}
