using DmTool.Application.Migrations;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.ListReplacedEntries;

public sealed record ListReplacedEntriesQuery(string SystemId, string Version) : IQuery<IReadOnlyList<EntryReplacementResponse>>;
