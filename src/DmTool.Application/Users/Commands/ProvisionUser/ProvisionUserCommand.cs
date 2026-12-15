using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Users.Commands.ProvisionUser;

public sealed record ProvisionUserCommand(string Subject, string? DisplayName, string? Email) : ICommand<UserId>;
