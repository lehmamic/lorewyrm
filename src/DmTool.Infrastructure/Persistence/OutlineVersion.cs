namespace DmTool.Infrastructure.Persistence;

internal static class OutlineVersion
{
    // No stored document has it, so an update with an incomplete aggregate never matches
    public const long NeverStored = -1;
}
