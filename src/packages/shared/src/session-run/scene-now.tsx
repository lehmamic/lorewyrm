import { useLingui } from '@lingui/react/macro';

import { Heading, HeadingSize, Spinner, Text, TextColor } from '@lorewyrm/design-system';

import { ArticleLanguageHint, useTextLanguage } from '../articles/article-language-hint';
import { ArticleMarkdown } from '../articles/article-markdown';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { QueryBoundary } from '../relay/query-boundary';
import { splitScene } from './scene-sections';
import { ReadAloud, SceneBlock } from './scene-tab.styled';
import { useSceneArticle } from './use-scene-article';

function SceneText({ sceneId }: { sceneId: string }) {
  const { t } = useLingui();
  const { summary, content, language, languages } = useSceneArticle(sceneId);
  const lang = useTextLanguage(language);
  const { readAloud, sequence, npcs: npcText, clues } = splitScene(content);

  return (
    <LinkScope self={{ kind: LinkKind.Article, id: sceneId }}>
      <ArticleLanguageHint language={language} languages={languages} />
      {summary && (
        <Text color={TextColor.Muted} lang={lang}>
          {summary}
        </Text>
      )}
      {!content && <Text color={TextColor.Muted}>{t`This scene has no text yet.`}</Text>}
      {readAloud && (
        <SceneBlock aria-labelledby="run-read-aloud-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-read-aloud-heading">
            {t`Read aloud`}
          </Heading>
          <ReadAloud lang={lang}>
            <MarkdownText language={language}>{readAloud}</MarkdownText>
          </ReadAloud>
        </SceneBlock>
      )}
      {sequence && (
        <SceneBlock aria-labelledby="run-sequence-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-sequence-heading">
            {t`Sequence`}
          </Heading>
          <ArticleMarkdown language={language}>{sequence}</ArticleMarkdown>
        </SceneBlock>
      )}
      {npcText && (
        <SceneBlock aria-labelledby="run-npc-text-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-npc-text-heading">
            {t`About the NPCs`}
          </Heading>
          <ArticleMarkdown language={language}>{npcText}</ArticleMarkdown>
        </SceneBlock>
      )}
      {clues && (
        <SceneBlock aria-labelledby="run-clues-heading">
          <Heading level={3} size={HeadingSize.Small} id="run-clues-heading">
            {t`Clues`}
          </Heading>
          <ArticleMarkdown language={language}>{clues}</ArticleMarkdown>
        </SceneBlock>
      )}
    </LinkScope>
  );
}

export function SceneNow({ sceneId, isDeleted }: { sceneId: string | null; isDeleted: boolean }) {
  const { t } = useLingui();

  return (
    <>
      {isDeleted && <Text color={TextColor.Muted}>{t`This scene was deleted. The path still shows its name.`}</Text>}
      {sceneId && (
        <QueryBoundary
          key={sceneId}
          fallback={<Spinner label={t`Loading`} />}
          errorFallback={<Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
        >
          <SceneText sceneId={sceneId} />
        </QueryBoundary>
      )}
    </>
  );
}
