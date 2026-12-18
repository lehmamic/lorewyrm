using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using Mediator;

namespace DmTool.Application.Worlds.Commands.TransferWorldOwnership;

public sealed record TransferWorldOwnershipCommand(WorldId WorldId, UserId NewOwnerId) : ICommand<WorldResponse>;
