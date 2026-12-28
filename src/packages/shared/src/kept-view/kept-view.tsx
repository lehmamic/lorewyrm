import { Activity, type ReactNode, useState } from 'react';

type KeptViewProps = { isShown: boolean; children: ReactNode };

export function KeptView({ isShown, children }: KeptViewProps) {
  const [wasShown, setWasShown] = useState(isShown);

  if (isShown && !wasShown) {
    setWasShown(true);
  }

  return (isShown || wasShown) && <Activity mode={isShown ? 'visible' : 'hidden'}>{children}</Activity>;
}
