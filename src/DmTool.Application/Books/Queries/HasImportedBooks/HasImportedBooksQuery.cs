using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Queries.HasImportedBooks;

public sealed record HasImportedBooksQuery(CampaignId CampaignId) : IQuery<bool>;
