import { useLingui } from '@lingui/react/macro';
import type { Ref } from 'react';

import { Alert, Tone } from '@lorewyrm/design-system';
import type { StepIssue } from '@lorewyrm/plugin-api';

import { useErrorMessage } from '../feedback/use-error-message';
import { type OpenPoint, OpenPoints } from './open-points';
import type { Problem } from './use-leave-workflow';
import { IssueList } from './workflow-runner.styled';

type RunnerNoticesProps = {
  problem: Problem | null;
  problemRef: Ref<HTMLDivElement>;
  openPoints: readonly OpenPoint[] | null;
  openPointsRef: Ref<HTMLDivElement>;
  isAllChosen: boolean;
  stepIssues: readonly StepIssue[];
  refusal: unknown;
  hasNarrowingFailed: boolean;
};

export function RunnerNotices(props: RunnerNoticesProps) {
  const { problem, problemRef, openPoints, openPointsRef, stepIssues, refusal, hasNarrowingFailed } = props;
  const { isAllChosen } = props;
  const { t } = useLingui();
  const messageOf = useErrorMessage();

  return (
    <>
      {problem && (
        <Alert
          ref={problemRef}
          tabIndex={-1}
          tone={Tone.Danger}
          title={problem.title}
          description={problem.description}
        />
      )}
      {openPoints && openPoints.length > 0 ? (
        <OpenPoints points={openPoints} ref={openPointsRef} />
      ) : (
        stepIssues.length > 0 && (
          <Alert tone={Tone.Warning} role="status" title={t`This step is not complete yet`}>
            <IssueList>
              {stepIssues.map((issue, position) => (
                <li key={`${issue.code}-${position}`}>{issue.message}</li>
              ))}
            </IssueList>
          </Alert>
        )
      )}
      {isAllChosen && <Alert tone={Tone.Success} role="status" title={t`Everything is chosen`} />}
      {refusal != null && (
        <Alert
          tone={Tone.Danger}
          title={t`The server did not accept your last choice`}
          description={messageOf(refusal)}
        />
      )}
      {hasNarrowingFailed && (
        <Alert
          tone={Tone.Warning}
          title={t`The rule system could not narrow down this step`}
          description={t`You see everything it offers in general.`}
        />
      )}
    </>
  );
}
