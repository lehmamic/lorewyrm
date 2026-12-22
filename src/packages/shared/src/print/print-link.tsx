import { Printer } from 'lucide-react';
import { Link } from 'react-router';

import { Button, type ControlSize } from '@lorewyrm/design-system';

import { usePrintCommand } from './use-print-command';

type PrintLinkProps = { id: string; label: string; path: string; size?: ControlSize };

export function PrintLink({ id, label, path, size }: PrintLinkProps) {
  usePrintCommand({ id, title: label, path });

  return (
    <Button asChild size={size} iconStart={<Printer aria-hidden />}>
      <Link to={path}>{label}</Link>
    </Button>
  );
}
