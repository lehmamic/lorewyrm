namespace DmTool.Application.Images;

// Without data when the caller has the image already
public sealed record ImageContentResponse(string ContentType, byte[]? Data, bool NeedsLicense = false);
