export type Html = { readonly markup: string };

type Value = Html | string | number | false | null | undefined | Value[];

const replacements: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => replacements[character]!);
}

export function trusted(markup: string): Html {
  return { markup };
}

function render(value: Value): string {
  if (Array.isArray(value)) {
    return value.map(render).join('');
  }
  if (value === null || value === undefined || value === false) {
    return '';
  }
  return typeof value === 'object' ? value.markup : escapeHtml(String(value));
}

export function html(parts: TemplateStringsArray, ...values: Value[]): Html {
  return trusted(parts.reduce((text, part, index) => `${text}${render(values[index - 1])}${part}`));
}
