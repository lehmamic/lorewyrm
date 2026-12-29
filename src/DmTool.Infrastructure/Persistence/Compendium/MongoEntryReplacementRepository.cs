using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed class MongoEntryReplacementRepository(IMongoDatabase database) : IEntryReplacementRepository
{
    private readonly IMongoCollection<EntryReplacementClaimDocument> _claims =
        database.GetCollection<EntryReplacementClaimDocument>(EntryReplacementClaimDocument.CollectionName);

    public Task ChooseAsync(EntryReplacement choice, CancellationToken cancellationToken) =>
        SaveAsync(
            [
                new EntryReplacementClaimDocument(
                    EntryReplacementClaimDocument.ChoiceId(choice.From.Value),
                    choice.From.SystemId.Value,
                    choice.To.Value,
                    choice.From.Value,
                    IsChosen: true),
            ],
            cancellationToken);

    public async Task ForgetChoicesAsync(IReadOnlyCollection<EntryReplacement> choices, CancellationToken cancellationToken)
    {
        foreach (var choice in choices)
        {
            var id = EntryReplacementClaimDocument.ChoiceId(choice.From.Value);
            var by = choice.To.Value;
            await _claims.DeleteOneAsync(claim => claim.Id == id && claim.By == by, cancellationToken);
        }
    }

    public Task KeepClaimsAsync(IReadOnlyCollection<ReplacementClaim> claims, CancellationToken cancellationToken) =>
        SaveAsync(
            [
                .. claims.Select(claim => new EntryReplacementClaimDocument(
                    EntryReplacementClaimDocument.ClaimId(claim.By.Value, claim.Replaces.Value),
                    claim.Replaces.SystemId.Value,
                    claim.By.Value,
                    claim.Replaces.Value,
                    IsChosen: false)),
            ],
            cancellationToken);

    private async Task SaveAsync(EntryReplacementClaimDocument[] documents, CancellationToken cancellationToken)
    {
        if (documents.Length > 0)
        {
            await _claims.BulkWriteAsync(
                documents.Select(document => new ReplaceOneModel<EntryReplacementClaimDocument>(
                    Builders<EntryReplacementClaimDocument>.Filter.Where(claim => claim.Id == document.Id), document)
                {
                    IsUpsert = true,
                }),
                cancellationToken: cancellationToken);
        }
    }
}
