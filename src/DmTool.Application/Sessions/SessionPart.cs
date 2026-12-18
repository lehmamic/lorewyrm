using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public delegate IEnumerable<object?> SessionPart(Session session);
