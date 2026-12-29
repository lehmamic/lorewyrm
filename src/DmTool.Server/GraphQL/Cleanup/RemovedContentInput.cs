namespace DmTool.Server.GraphQL.Cleanup;

[GraphQLDescription("A removed entry (entryId), a removed layer (entryId and packId) or a retired pack (packId).")]
public sealed record RemovedContentInput(string? EntryId, string? PackId);
