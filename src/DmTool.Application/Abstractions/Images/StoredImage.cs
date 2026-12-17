using DmTool.Domain.Images;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Application.Abstractions.Images;

public sealed record StoredImage(ImageId Id, string ContentType, byte[] Data, UserId? UploadedBy, Instant UploadedAt);
