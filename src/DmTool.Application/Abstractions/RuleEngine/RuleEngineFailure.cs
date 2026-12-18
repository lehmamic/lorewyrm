namespace DmTool.Application.Abstractions.RuleEngine;

public enum RuleEngineFailure
{
    Timeout,
    MemoryLimit,
    RecursionLimit,
    ScriptError,
    UnsupportedApi,
    UnsupportedOperation,
    UnknownPlugin,
    MissingEntry,
}
