using DmTool.Domain.Sessions;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record PrepTaskDocument(PrepTaskId Id, string Text, bool IsDone);
