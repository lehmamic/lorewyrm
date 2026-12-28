import { useLingui } from '@lingui/react/macro';
import { ChevronDown, Eye } from 'lucide-react';
import { useId, useRef } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { ArticleStatus, articleStatuses } from './article-status';
import { StatusActions, StatusControl, StatusLabel } from './article-status-control.styled';
import { StatusOption } from './article-status-dot.styled';
import { ArticleStatusMark } from './article-status-mark';
import { useArticleLabels } from './use-article-labels';
import type { ArticleStatusChange } from './use-article-status-change';

export type ArticleStatusControlProps = ArticleStatusChange & {
  status: string;
  isNpc: boolean;
};

export function ArticleStatusControl({ status, isNpc, change, isProcessing }: ArticleStatusControlProps) {
  const { t } = useLingui();
  const { statusLabel } = useArticleLabels();
  const labelId = useId();
  const hintId = useId();
  const menuRef = useRef<HTMLButtonElement>(null);
  const label = statusLabel(status);
  const isPublished = status === ArticleStatus.Published;

  const hint = () => {
    if (isPublished) {
      return isNpc
        ? t`Players see everything except what is behind the screen: motivation, relationships, rumours, secret, stat block and loot.`
        : t`Players see the whole article.`;
    }

    if (status === ArticleStatus.Ready) {
      return isNpc
        ? t`Fully prepared, not visible to players. Once published, they see everything except what is behind the screen: motivation, relationships, rumours, secret, stat block and loot.`
        : t`Fully prepared, not visible to players. Once published, they see all of it.`;
    }

    return isNpc
      ? t`Players do not see this NPC. Once published, they see everything except what is behind the screen: motivation, relationships, rumours, secret, stat block and loot.`
      : t`Players do not see this article. Once published, they see all of it.`;
  };

  const publish = async () => {
    await change(ArticleStatus.Published);
    menuRef.current?.focus();
  };

  return (
    <StatusControl role="group" aria-labelledby={labelId} aria-describedby={hintId}>
      <StatusLabel id={labelId}>{t`Status`}</StatusLabel>
      <StatusActions>
        {!isPublished && (
          <Button
            size={ControlSize.Small}
            variant={ButtonVariant.Primary}
            iconStart={<Eye aria-hidden />}
            isLoading={isProcessing}
            aria-describedby={hintId}
            onClick={() => void publish()}
          >
            {t`Publish`}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuRef}
              size={ControlSize.Small}
              iconStart={<ArticleStatusMark status={status} />}
              iconEnd={<ChevronDown aria-hidden />}
              aria-label={t`Change status: ${label}`}
            >
              {label}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup value={status} onValueChange={(next) => void change(next as ArticleStatus)}>
              {articleStatuses.map((option) => (
                <DropdownMenuRadioItem key={option} value={option} disabled={isProcessing}>
                  <StatusOption>
                    <ArticleStatusMark status={option} />
                    {statusLabel(option)}
                  </StatusOption>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </StatusActions>
      <Text id={hintId} color={TextColor.Muted}>
        {hint()}
      </Text>
    </StatusControl>
  );
}
