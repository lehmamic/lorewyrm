using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record UserPage(IReadOnlyList<User> Users, int TotalCount);
