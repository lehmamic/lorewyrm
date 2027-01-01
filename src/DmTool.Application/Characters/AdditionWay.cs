using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters;

internal sealed record AdditionWay(string Id, AdditionCost? Cost, string? Consumes, AdditionRoll? Roll)
{
    public AdditionOutcome OutcomeOf(int? rollTotal)
    {
        if (Roll is null)
        {
            return rollTotal is null
                ? new AdditionOutcome(true, Cost is not null, Consumes is not null)
                : throw new InvalidInputException($"The way '{Id}' needs no roll, so send no roll total.");
        }

        if (rollTotal is not { } total)
        {
            throw new InvalidInputException(
                $"The way '{Id}' needs a roll of at least {Roll.Target}. Send the total of the roll.");
        }

        return total >= Roll.Target
            ? new AdditionOutcome(true, Cost is not null, Consumes is not null)
            : new AdditionOutcome(false, Cost is not null && Roll.LosesCost, Consumes is not null && Roll.LosesItem);
    }
}
