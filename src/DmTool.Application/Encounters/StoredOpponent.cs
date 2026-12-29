using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Encounters;

internal readonly record struct StoredOpponent(Campaign Campaign, CompendiumEntryId? EntryId, ArticleId? NpcId);
