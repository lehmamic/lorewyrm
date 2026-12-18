using DmTool.Domain.Statblocks;

namespace DmTool.Server.GraphQL.Statblocks;

public sealed record StatblockViewKey(StatblockId Id, string Locale);
