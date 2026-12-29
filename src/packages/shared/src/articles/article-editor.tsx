import { useLingui } from '@lingui/react/macro';
import { type FormEvent, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import {
  Alert,
  Button,
  ButtonVariant,
  dismissToast,
  DocumentAside,
  DocumentLayout,
  DocumentMain,
  Field,
  Input,
  Select,
  Tone,
} from '@lorewyrm/design-system';

import { useAnnounceUnsavedInput } from '../app-steering/unsaved-input-context';
import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type { Locale } from '../i18n/locale';
import { useLocale } from '../i18n/locale-provider';
import { useLanguageName } from '../i18n/use-language-name';
import { AliasInput } from '../links/alias-input';
import { MarkdownInput } from '../markdown/markdown-input';
import { isPerson, type NpcDraft } from '../npcs/npc-draft';
import { NpcFields } from '../npcs/npc-fields';
import { ArticleCategory } from './article-category';
import { type ArticleDraft, type ArticleInput, articleInputOf, textShapeOf } from './article-draft';
import { ArticleEditorForm, EditorActions, MetaFields } from './article-editor.styled';
import { ArticleLanguageSwitch, LanguageTag } from './article-language-switch';
import type { ArticleListItem } from './article-list-item';
import { ArticleReferenceField } from './article-reference-field';
import { type ArticleScope, ArticleScopeKind } from './article-scope';
import { type ArticleTextDraft, emptyText, languagesWithText, languageWithoutName } from './article-texts';
import { descendantIds } from './article-tree';
import { referenceFieldsOf } from './reference-fields';
import { SceneTransitionsField } from './scene-transitions-field';
import { useArticleLabels } from './use-article-labels';
import { useCategoryOptions } from './use-category-options';
import { useCreateArticleInScope } from './use-create-article-in-scope';

// What a form starts with beside the saved article, in the given language or that of the user.
export type ArticleEditRequest = { language?: Locale; name?: string; summary?: string; content?: string };

function draftWith(saved: ArticleDraft, { language, ...texts }: ArticleEditRequest, fallback: Locale): ArticleDraft {
  const into = language ?? fallback;

  return { ...saved, texts: { ...saved.texts, [into]: { ...saved.texts[into], ...texts } } };
}

export type ArticleEditorProps = {
  articleId: string | null;
  saved: ArticleDraft;
  initialDraft?: ArticleEditRequest;
  label: string;
  submitLabel: string;
  scope: ArticleScope;
  articles: readonly ArticleListItem[];
  candidates: readonly ArticleListItem[];
  isCompanion?: boolean;
  chosenEntryId?: string | null;
  isProcessing: boolean;
  onSave: (input: ArticleInput) => Promise<void>;
  onCancel: () => void;
  onCandidatesChanged: () => void;
};

export const articleNameMaximumLength = 200;
const roleMaximumLength = 200;

export function ArticleEditor({
  articleId,
  saved: loaded,
  initialDraft,
  label,
  submitLabel,
  scope,
  articles,
  candidates,
  isCompanion = false,
  chosenEntryId = null,
  isProcessing,
  onSave,
  onCancel,
  onCandidatesChanged,
}: ArticleEditorProps) {
  const { t } = useLingui();
  const { fieldLabel } = useArticleLabels();
  const showError = useErrorToast();
  const categoryOptions = useCategoryOptions(scope);
  const { create } = useCreateArticleInScope(scope);
  const { locale } = useLocale();
  const languageName = useLanguageName();
  const showUndo = useUndoToast();
  const [saved] = useState(loaded);
  const [draft, setDraft] = useState<ArticleDraft>(() => draftWith(saved, initialDraft ?? {}, locale));
  const [selected, setSelected] = useState<Locale>(() => initialDraft?.language ?? locale);
  const [nameError, setNameError] = useState<Locale | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // The removed text that the undo toast can bring back, until something else is written in its language.
  const removal = useRef<{ language: Locale; toastId: string } | null>(null);
  const [created, setCreated] = useState<ArticleListItem[]>([]);
  const isCampaign = scope.kind === ArticleScopeKind.Campaign;

  useEffect(
    () => () => {
      if (removal.current) {
        dismissToast(removal.current.toastId);
      }
    },
    [],
  );
  const isNew = articleId === null;

  useAnnounceUnsavedInput(JSON.stringify(draft) !== JSON.stringify(saved));

  const known = useMemo(() => {
    const ids = new Set(candidates.map((candidate) => candidate.id));
    return [...candidates, ...created.filter((candidate) => !ids.has(candidate.id))].filter(
      (candidate) => candidate.id !== articleId,
    );
  }, [articleId, candidates, created]);

  const parentCandidates = useMemo(() => {
    const excluded = articleId === null ? new Set<string>() : descendantIds(articles, articleId);
    return known.filter((candidate) => candidate.isCampaignArticle === isCampaign && !excluded.has(candidate.id));
  }, [articleId, articles, isCampaign, known]);

  const isScene = draft.category === ArticleCategory.Scene;
  const scenes = useMemo(
    () => known.filter((candidate) => candidate.isCampaignArticle && candidate.category === ArticleCategory.Scene),
    [known],
  );
  const fields = referenceFieldsOf(draft.category);
  const isNpc = isCampaign && isPerson(draft.category);
  const scenePlaceholder = [t`> The text you read aloud`, t`What happens in this scene`, t`## Clues`, t`## NPCs`].join(
    '\n\n',
  );
  const set = (patch: Partial<ArticleDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setNpc = (patch: Partial<NpcDraft>) =>
    setDraft((current) => ({ ...current, npc: current.npc && { ...current.npc, ...patch } }));
  const forgetRemoval = (language: Locale) => {
    if (removal.current?.language === language) {
      dismissToast(removal.current.toastId);
      removal.current = null;
    }
  };
  const changeText = (language: Locale, change: (text: ArticleTextDraft) => ArticleTextDraft) => {
    forgetRemoval(language);
    setDraft((current) => ({
      ...current,
      texts: { ...current.texts, [language]: change(current.texts[language]) },
    }));
  };
  const text = draft.texts[selected];
  const setText = (patch: Partial<ArticleTextDraft>) => changeText(selected, (current) => ({ ...current, ...patch }));
  const shape = textShapeOf(draft, isCampaign);
  const written = languagesWithText(draft.texts, shape);
  const stored = languagesWithText(saved.texts, textShapeOf(saved, isCampaign));
  const needsName = written.includes(selected) || written.length === 0;
  const isNameMissing = nameError === selected && !text.name.trim();

  const assignLanguage = (to: Locale) => {
    forgetRemoval(to);
    setDraft((current) => ({
      ...current,
      texts: { ...current.texts, [to]: current.texts[selected], [selected]: emptyText() },
    }));
    setSelected(to);
  };

  const removeText = () => {
    const language = selected;
    const removed = draft.texts[language];
    const name = languageName(language);
    changeText(language, emptyText);
    const toastId = showUndo({
      title: t`${name} text removed`,
      onUndo: () => changeText(language, () => removed),
    });
    removal.current = { language, toastId };
  };

  const createFrom = async (
    name: string,
    category: string,
    assign: (id: string) => void,
    parentId: string | null = null,
  ) => {
    try {
      const article = await create({ name, category, parentId, language: locale });
      setCreated((current) => [...current, article]);
      assign(article.id);
      onCandidatesChanged();
    } catch (error) {
      showError(error);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();

    const unnamed = languageWithoutName(draft.texts, shape, selected);
    if (unnamed) {
      flushSync(() => {
        setSelected(unnamed);
        setNameError(unnamed);
      });
      nameRef.current?.focus();
      return;
    }

    try {
      await onSave(articleInputOf(draft, saved, selected, isCampaign));
    } catch (error) {
      showError(error);
    }
  };

  return (
    <ArticleEditorForm onSubmit={(event) => void save(event)} aria-label={label} noValidate>
      <DocumentLayout>
        <DocumentMain>
          <ArticleLanguageSwitch
            selected={selected}
            written={written}
            stored={stored}
            foreign={draft.foreignLanguages}
            onSelect={setSelected}
            onAssign={assignLanguage}
            onRemove={removeText}
          />
          {/* Keyed, so that no editor keeps the history or the half-typed input of another language. */}
          <Fragment key={selected}>
            <Field label={t`Name`} required={needsName} error={isNameMissing ? t`Enter a name.` : undefined}>
              <Input
                ref={nameRef}
                value={text.name}
                onChange={(event) => setText({ name: event.target.value })}
                maxLength={articleNameMaximumLength}
                lang={selected}
                autoFocus={isNew}
              />
            </Field>
            <Field
              label={t`Aliases`}
              description={
                isNpc
                  ? t`Other names. Texts link to the article by these names too. Players see them once the NPC is published.`
                  : t`Other names. Texts link to the article by these names too.`
              }
            >
              <AliasInput
                value={text.aliases}
                onChange={(aliases) => setText({ aliases })}
                maxLength={articleNameMaximumLength}
              />
            </Field>
            <Field label={t`Short description`} description={t`One line, shown in lists and links.`}>
              <Input
                value={text.summary}
                onChange={(event) => setText({ summary: event.target.value })}
                lang={selected}
              />
            </Field>
            <Field label={t`Content`}>
              <MarkdownInput
                language={selected}
                value={text.content}
                onChange={(content) => setText({ content })}
                minRows={14}
                placeholder={isScene ? scenePlaceholder : undefined}
              />
            </Field>
          </Fragment>
          {isNpc && !draft.npc && (
            <Alert
              tone={Tone.Info}
              title={t`Save the article as a person first`}
              description={t`Then it gets the fields of an NPC. Earlier NPC details come back.`}
            />
          )}
        </DocumentMain>
        <DocumentAside label={t`Details`} isSticky={!isNpc}>
          <MetaFields>
            <Field label={t`Category`}>
              <Select
                options={categoryOptions}
                value={draft.category}
                onValueChange={(category) => set({ category })}
              />
            </Field>
            <Field label={t`Belongs to`} description={t`The parent article in the tree, such as a city or a chapter.`}>
              <ArticleReferenceField
                value={draft.parentId}
                onChange={(parentId) => set({ parentId })}
                candidates={parentCandidates}
                createCategory={draft.category}
                onCreate={
                  isNew
                    ? undefined
                    : (name, category) => void createFrom(name, category, (parentId) => set({ parentId }))
                }
              />
            </Field>
            {isPerson(draft.category) && (
              <Field
                key={selected}
                label={
                  <>
                    {t`Role`}
                    <LanguageTag language={selected} />
                  </>
                }
                description={t`What the person is or does, such as harbour master.`}
              >
                <Input
                  value={text.role}
                  onChange={(event) => setText({ role: event.target.value })}
                  maxLength={roleMaximumLength}
                  lang={selected}
                />
              </Field>
            )}
            {fields.map((field) => (
              <Field key={field.name} label={fieldLabel(field.name)}>
                <ArticleReferenceField
                  value={draft.references[field.name] ?? null}
                  onChange={(target) => set({ references: { ...draft.references, [field.name]: target } })}
                  candidates={known}
                  preferredCategories={field.targets}
                  onCreate={
                    isNew
                      ? undefined
                      : (name, category) =>
                          void createFrom(name, category, (target) =>
                            setDraft((current) => ({
                              ...current,
                              references: { ...current.references, [field.name]: target },
                            })),
                          )
                  }
                />
              </Field>
            ))}
            {isScene && (
              <SceneTransitionsField
                value={draft.transitions}
                onChange={(change) => setDraft((current) => ({ ...current, transitions: change(current.transitions) }))}
                scenes={scenes}
                onCreate={
                  isNew
                    ? undefined
                    : (name, assign) => void createFrom(name, ArticleCategory.Scene, assign, draft.parentId)
                }
              />
            )}
            {isNpc && draft.npc && (
              <NpcFields
                campaignId={scope.id}
                draft={draft.npc}
                isCompanion={isCompanion}
                chosenEntryId={chosenEntryId}
                onChange={setNpc}
                language={selected}
                texts={text.npc}
                onTextsChange={(patch) =>
                  changeText(selected, (current) => ({ ...current, npc: { ...current.npc, ...patch } }))
                }
              />
            )}
          </MetaFields>
          <EditorActions data-pinned={isNpc || undefined}>
            <Button type="submit" variant={ButtonVariant.Primary} isLoading={isProcessing}>
              {submitLabel}
            </Button>
            <Button type="button" variant={ButtonVariant.Ghost} disabled={isProcessing} onClick={onCancel}>
              {t`Cancel`}
            </Button>
          </EditorActions>
        </DocumentAside>
      </DocumentLayout>
    </ArticleEditorForm>
  );
}
