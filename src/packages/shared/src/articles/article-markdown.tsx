import { MarkdownText } from '../markdown/markdown-text';
import { useTextLanguage } from './article-language-hint';

export type ArticleMarkdownProps = { children: string; language: string | null | undefined };

export function ArticleMarkdown({ children, language }: ArticleMarkdownProps) {
  return (
    <div lang={useTextLanguage(language)}>
      <MarkdownText language={language}>{children}</MarkdownText>
    </div>
  );
}
