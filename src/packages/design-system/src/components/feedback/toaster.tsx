import { X } from 'lucide-react';
import { Toast } from 'radix-ui';

import { Button } from '../core/button';
import { ButtonVariant } from '../core/button-variant';
import { ControlSize } from '../core/control-size';
import { IconButton } from '../core/icon-button';
import { Tone } from '../core/tone';
import { dismissToast, useToasts } from './toast-store';
import {
  ToastActions,
  ToastBody,
  ToastDescription,
  ToastIcon,
  ToastRoot,
  ToastTitle,
  ToastViewport,
} from './toaster.styled';
import { ToneIcon } from './tone-icon';

type ToasterProps = {
  closeLabel?: string;
  regionLabel: string;
  duration?: number;
};

export function Toaster({ closeLabel, regionLabel, duration = 5000 }: ToasterProps) {
  const toasts = useToasts();

  return (
    <Toast.Provider duration={duration} swipeDirection="down" label={regionLabel}>
      {toasts.map((entry) => {
        const tone = entry.tone ?? Tone.Neutral;

        return (
          <ToastRoot
            key={entry.revision}
            open={entry.open}
            duration={entry.duration}
            type={tone === Tone.Danger ? 'foreground' : 'background'}
            onOpenChange={(open) => {
              if (!open) {
                dismissToast(entry.id);
              }
            }}
          >
            {tone !== Tone.Neutral && (
              <ToastIcon $tone={tone}>
                <ToneIcon tone={tone} />
              </ToastIcon>
            )}
            <ToastBody>
              <ToastTitle>{entry.title}</ToastTitle>
              {entry.description && <ToastDescription>{entry.description}</ToastDescription>}
            </ToastBody>
            {(entry.action || closeLabel) && (
              <ToastActions>
                {entry.action && (
                  <Toast.Action asChild altText={entry.action.altText ?? entry.action.label}>
                    <Button variant={ButtonVariant.Ghost} size={ControlSize.Small} onClick={entry.action.onClick}>
                      {entry.action.label}
                    </Button>
                  </Toast.Action>
                )}
                {closeLabel && (
                  <Toast.Close asChild>
                    <IconButton label={closeLabel} icon={<X aria-hidden />} size={ControlSize.Small} tooltip={false} />
                  </Toast.Close>
                )}
              </ToastActions>
            )}
          </ToastRoot>
        );
      })}
      <ToastViewport label={regionLabel} />
    </Toast.Provider>
  );
}
