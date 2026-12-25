namespace DmTool.Server.Errors;

internal sealed record FailedPlugin(string Id, string Version, IReadOnlyDictionary<string, string> Name);
