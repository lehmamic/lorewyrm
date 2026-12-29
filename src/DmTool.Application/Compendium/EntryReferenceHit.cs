using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;

namespace DmTool.Application.Compendium;

internal sealed record EntryReferenceHit(
    string EntryId, CompendiumReferencePlace Place, MigrationSubjectKind Kind, Guid Id, IReferencesEntries Document, bool IsBackup = false);
