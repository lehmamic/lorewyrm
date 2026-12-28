import { Activity, type ReactNode, useState } from 'react';

import { KeepUnsavedInput } from '../app-steering/unsaved-input-context';

type KeptViewProps = { isShown: boolean; children: ReactNode };

export function KeptView({ isShown, children }: KeptViewProps) {
  const [wasShown, setWasShown] = useState(isShown);

  if (isShown && !wasShown) {
    setWasShown(true);
  }

  return (
    (isShown || wasShown) && (
      <KeepUnsavedInput isShown={isShown}>
        <Activity mode={isShown ? 'visible' : 'hidden'}>{children}</Activity>
      </KeepUnsavedInput>
    )
  );
}
