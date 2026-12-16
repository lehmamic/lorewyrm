using DmTool.Domain.Images;
using Mediator;

namespace DmTool.Application.Images.Queries.GetImage;

public sealed record GetImageQuery(ImageId ImageId) : IQuery<ImageContentResponse>;
