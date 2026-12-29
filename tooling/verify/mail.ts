export async function searchMails(mailUrl: string, to: string, subject: string): Promise<string[]> {
  const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
  const found = (await (await fetch(`${mailUrl}/api/v1/search?query=${query}`)).json()) as {
    messages: { ID: string }[];
  };
  return found.messages.map(({ ID }) => ID);
}

export async function readMail(mailUrl: string, id: string): Promise<string> {
  const { Text } = (await (await fetch(`${mailUrl}/api/v1/message/${id}`)).json()) as { Text: string };
  return Text.trimEnd();
}

export function findLink(text: string, label = ''): string {
  const start = text.indexOf(label);
  const link = start < 0 ? undefined : /https?:\/\/\S+/.exec(text.slice(start))?.[0];
  if (!link) {
    throw new Error(label ? `The mail has no link after "${label}".` : 'The mail has no link.');
  }
  return link;
}

export async function readMailFiles(mailUrl: string, id: string): Promise<string> {
  const { Attachments } = (await (await fetch(`${mailUrl}/api/v1/message/${id}`)).json()) as {
    Attachments: { PartID: string; FileName: string }[];
  };
  const files = await Promise.all(
    Attachments.map(async ({ PartID, FileName }) => {
      const content = await (await fetch(`${mailUrl}/api/v1/message/${id}/part/${PartID}`)).text();
      return `${FileName}\n${unfold(content)}`;
    }),
  );
  return files.join('\n');
}

// Calendar files break long lines
export const unfold = (text: string) => text.replace(/\r?\n /g, '').replaceAll('\r\n', '\n');
