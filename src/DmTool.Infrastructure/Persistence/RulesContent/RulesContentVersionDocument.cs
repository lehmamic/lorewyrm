namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed record RulesContentVersionDocument(string Id, string Version)
{
    public const string CollectionName = "rulesContentVersion";

    public const string CurrentId = "current";
}
