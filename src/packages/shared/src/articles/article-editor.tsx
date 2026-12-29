import { useLingui } from '@lingui/react/macro';
import { type FormEvent, useMemo, useState } from 'react';

import {
  Alert,
  Button,
  ButtonVariant,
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
import { AliasInput } from '../links/alias-input';
import { MarkdownInput } from '../markdown/markdown-input';
import { isPerson, type NpcDraft } from '../npcs/npc-draft';
import { NpcFields } from '../npcs/npc-fields';
import { ArticleCategory } from './article-category';
import { type ArticleDraft, type ArticleInput, articleInputOf } from './article-draft';
import { ArticleEditorForm, EditorActions, MetaFields } from './article-editor.styled';
import type { ArticleListItem } from './article-list-item';
import { ArticleReferenceField } from './article-reference-field';
import { type ArticleScope, ArticleScopeKind } from './article-scope';
import { descendantIds } from './article-tree';
import { referenceFieldsOf } from './reference-fields';
import { SceneTransitionsField } from './scene-transitions-field';
import { useArticleLabels } from './use-article-labels';
import { useCategoryOptions } from './use-category-options';
import { useCreateArticleInScope } from './use-create-article-in-scope';

export type ArticleTextDraft = { name?: string; summary?: string; content?: string };

export type ArticleEditorProps = {
  articleId: string | null;
  saved: ArticleDraft;
  initialDraft?: ArticleTextDraft;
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
  const [saved] = useState(loaded);
  const [draft, setDraft] = useState<ArticleDraft>({ ...saved, ...initialDraft });
  const [created, setCreated] = useState<ArticleListItem[]>([]);
  const isCampaign = scope.kind === ArticleScopeKind.Campaign;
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

  const createFrom = async (
    name: string,
    category: string,
    assign: (id: string) => void,
    parentId: string | null = null,
  ) => {
    try {
      const article = await create({ name, category, parentId });
      setCreated((current) => [...current, article]);
      assign(article.id);
      onCandidatesChanged();
    } catch (error) {
      showError(error);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();

    try {
      await onSave(articleInputOf(draft, saved, isCampaign));
    } catch (error) {
      showError(error);
    }
  };

  return (
    <ArticleEditorForm onSubmit={(event) => void save(event)} aria-label={label}>
      <DocumentLayout>
        <DocumentMain>
          <Field label={t`Name`} required>
            <Input
              value={draft.name}
              onChange={(event) => set({ name: event.target.value })}
              maxLength={articleNameMaximumLength}
              required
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
              value={draft.aliases}
              onChange={(aliases) => set({ aliases })}
              maxLength={articleNameMaximumLength}
            />
          </Field>
          <Field label={t`Short description`} description={t`One line, shown in lists and links.`}>
            <Input value={draft.summary} onChange={(event) => set({ summary: event.target.value })} />
          </Field>
          <Field label={t`Content`}>
            <MarkdownInput
              value={draft.content}
              onChange={(content) => set({ content })}
              minRows={14}
              placeholder={isScene ? scenePlaceholder : undefined}
            />
          </Field>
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
              <Field label={t`Role`} description={t`What the person is or does, such as harbour master.`}>
                <Input
                  value={draft.role}
                  onChange={(event) => set({ role: event.target.value })}
                  maxLength={roleMaximumLength}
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
