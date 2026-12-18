using DmTool.Domain.Statblocks;
using Mediator;

namespace DmTool.Application.Statblocks.Commands.DeleteStatblock;

public sealed record DeleteStatblockCommand(StatblockId StatblockId) : ICommand<StatblockId>;
