using DmTool.Domain.Images;
using NodaTime;

namespace DmTool.Application.Abstractions.Images;

public sealed record StoredImageInfo(ImageId Id, bool IsUploadedByUser, Instant UploadedAt, long Bytes);
