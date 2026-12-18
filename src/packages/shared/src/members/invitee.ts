export type InviteeInput = { userId: string } | { email: string } | { name: string };

export function inviteeOf(text: string): InviteeInput {
  const trimmed = text.trim();

  return trimmed.includes('@') ? { email: trimmed } : { name: trimmed };
}
