namespace DmTool.Domain.Characters;

// Base is the finished level below at the time of the step back, so that a change there can be carried into State
public sealed record WaitingLevel(string WorkflowId, string State, string Base);
