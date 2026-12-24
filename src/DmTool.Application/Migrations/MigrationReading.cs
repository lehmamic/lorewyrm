using DmTool.Application.Compendium;

namespace DmTool.Application.Migrations;

internal sealed record MigrationReading(CompendiumEntryLookup Entries, bool WithBooksOfCaller);
