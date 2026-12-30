using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Images;

public sealed record StoredImageOrigin(string ContentType, UserId? UploadedBy);
