using DmTool.Application.Abstractions.Persistence;

namespace DmTool.Application.Migrations;

internal sealed record MigrationReading(ICompendiumEntryReader Entries, bool WithBooksOfCaller);
