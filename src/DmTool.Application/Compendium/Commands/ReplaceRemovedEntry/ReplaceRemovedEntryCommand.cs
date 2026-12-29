using DmTool.Application.Migrations;
using Mediator;

namespace DmTool.Application.Compendium.Commands.ReplaceRemovedEntry;

public sealed record ReplaceRemovedEntryCommand(string EntryId, string ReplacementId, string Locale)
    : ICommand<MigrationRunResponse>;
