namespace DmTool.Server.Errors;

internal sealed record ClientError(ClientErrorKind Kind, string Message);
