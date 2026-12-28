using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Domain.Articles;
using Mediator;

namespace DmTool.Application.Articles.Commands.ChangeNpcVitals;

public sealed record ChangeNpcVitalsCommand(
    ArticleId ArticleId,
    int? MaximumHitPoints,
    int Damage,
    int TemporaryHitPoints,
    IReadOnlyList<FighterConditionData> Conditions) : ICommand<ArticleResponse>;
