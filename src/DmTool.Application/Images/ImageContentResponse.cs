namespace DmTool.Application.Images;

public sealed record ImageContentResponse(string ContentType, byte[]? Data, bool NeedsLicense = false);
