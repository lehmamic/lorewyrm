using DmTool.Domain.Images;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Images;

public sealed record StoredImageInfo(ImageId Id, string ContentType, UserId? UploadedBy, Instant UploadedAt, long Bytes)
{
    public bool IsUploadedByUser => UploadedBy is not null;
}
