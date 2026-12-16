using Mediator;

namespace DmTool.Application.Images.Commands.UploadImage;

public sealed record UploadImageCommand(string ContentType, byte[] Data) : ICommand<ImageResponse>;
