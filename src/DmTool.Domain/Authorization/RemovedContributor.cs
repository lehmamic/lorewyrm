using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Authorization;

public sealed record RemovedContributor(UserId UserId, Instant RemovedAt);
