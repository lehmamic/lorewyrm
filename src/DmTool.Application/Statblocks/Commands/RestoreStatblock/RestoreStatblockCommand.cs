using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Commands.RestoreStatblock;

public sealed record RestoreStatblockCommand(StatblockId StatblockId) : ICommand<StatblockResponse>;
