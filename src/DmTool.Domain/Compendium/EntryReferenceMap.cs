namespace DmTool.Domain.Compendium;

public delegate string EntryReferenceMap(
    string path, EntryReferenceForm form, string value, int maxLength = int.MaxValue);
