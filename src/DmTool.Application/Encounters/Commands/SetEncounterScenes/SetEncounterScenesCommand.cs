using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using Mediator;

namespace DmTool.Application.Encounters.Commands.SetEncounterScenes;

public sealed record SetEncounterScenesCommand(EncounterId EncounterId, IReadOnlyList<ArticleId> SceneIds)
    : ICommand<EncounterResponse>;
