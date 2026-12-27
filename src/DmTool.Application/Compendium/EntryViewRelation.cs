using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium;

internal sealed record EntryViewRelation(string Facet, LocalizedText? Label, LocalizedText? ReverseLabel);
