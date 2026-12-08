using MongoDB.Bson;

namespace DmTool.Infrastructure.DataProtection;

internal sealed record DataProtectionKeyDocument(ObjectId Id, string FriendlyName, string Xml);
