using MongoDB.Bson.Serialization.Attributes;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryReplacementClaimDocument(
    string Id, string SystemId, string By, string Replaces, [property: BsonIgnoreIfDefault] bool IsChosen)
{
    public const string CollectionName = "entryReplacements";

    public static string ChoiceId(string replaced) => replaced;

    public static string ClaimId(string by, string replaced) => $"{by}>{replaced}";
}
