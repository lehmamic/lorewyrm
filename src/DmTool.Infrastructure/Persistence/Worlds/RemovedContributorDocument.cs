using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Worlds;

internal sealed record RemovedContributorDocument(UserId UserId, Instant RemovedAt, WorldRole? Role = null);
