using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Compendium.Commands.ReplaceRemovedEntry;

public sealed partial class ReplaceRemovedEntryCommandHandler(
    CompendiumEntryLookup lookup,
    IEntryReplacementRepository choices,
    EntryReplacementCatalog catalog,
    MigrationRuns runs,
    MigrationRunResponses responses,
    ContentPackWriteLock writeLock,
    ICompendiumSourceAccess sourceAccess,
    ICurrentUser currentUser,
    IAuthorizationPolicy policy,
    ILogger<ReplaceRemovedEntryCommandHandler> logger)
    : ICommandHandler<ReplaceRemovedEntryCommand, MigrationRunResponse>
{
    public async ValueTask<MigrationRunResponse> Handle(
        ReplaceRemovedEntryCommand command, CancellationToken cancellationToken)
    {
        policy.EnsureAdministrator();
        var (id, replacementId) = (Parse(command.EntryId), Parse(command.ReplacementId));

        using var held = await writeLock.AcquireAsync(cancellationToken);
        var stored = await lookup.FindStoredAsync([id, replacementId], cancellationToken);
        var entry = stored.GetValueOrDefault(id);
        if (entry is null || !entry.Layers.Any(layer => layer.IsRemoved))
        {
            throw new InvalidInputException($"The entry '{id}' is not removed.");
        }

        if (stored.GetValueOrDefault(replacementId) is not { IsRemoved: false } replacement)
        {
            throw new InvalidInputException($"The entry '{replacementId}' is not in the compendium.");
        }

        if (id == replacementId || id.SystemId != replacementId.SystemId || id.Type != replacementId.Type)
        {
            throw new InvalidInputException("Choose another entry of the same rule system and type.");
        }

        var choice = new EntryReplacement(id, replacementId);
        var former = (await lookup.LoadReplacementsAsync(id.SystemId, plugin: null, cancellationToken)).ReplacedBy(id);
        if (entry.IsRemoved)
        {
            await choices.ChooseAsync(choice, cancellationToken);
            catalog.Invalidate();
        }

        var access = await sourceAccess.GetAsync(campaignId: null, SourceScope.Reader, cancellationToken);
        var run = await runs.EnsureForChoiceAsync(
            id.SystemId,
            [choice, .. former.Select(CompendiumEntryId.From).Where(alias => alias != replacementId).Select(alias => new EntryReplacement(alias, replacementId))],
            new ReplacementCause(entry.Read(access).NameIn(command.Locale), replacement.Read(access).NameIn(command.Locale)),
            cancellationToken);
        LogChosen(replacementId.Value, id.Value, currentUser.Id.Value);

        return (await responses.CreateAsync([run], cancellationToken))[0];
    }

    private static CompendiumEntryId Parse(string value) =>
        CompendiumEntryId.TryFrom(value, out var id)
            ? id
            : throw new InvalidInputException($"'{value}' is not a compendium entry id.");

    [LoggerMessage(
        Level = LogLevel.Information, Message = "{ReplacementId} was chosen as the replacement of {EntryId} by {AdministratorId}.")]
    private partial void LogChosen(string replacementId, string entryId, Guid administratorId);
}
