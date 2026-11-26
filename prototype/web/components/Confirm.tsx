import { useEffect, useRef, useState } from 'react';
import { setConfirmImpl, useDialog } from '../lib';

type Req = { title: string; text?: string; confirm?: string; cancel?: string; danger?: boolean; resolve: (b: boolean) => void };

function ConfirmDialog({ req, onDone }: { req: Req; onDone: (b: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, () => onDone(false));
  return (
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && onDone(false)}>
      <div ref={ref} className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={req.text ? 'confirm-text' : undefined}>
        <h2 id="confirm-title">{req.title}</h2>
        {req.text && <p id="confirm-text">{req.text}</p>}
        <div className="row-end">
          <button className="btn" data-autofocus onClick={() => onDone(false)}>{req.cancel ?? 'Abbrechen'}</button>
          <button className={'btn ' + (req.danger ? 'danger' : 'primary')} onClick={() => onDone(true)}>{req.confirm ?? 'OK'}</button>
        </div>
      </div>
    </div>
  );
}

/** mount once; makes `confirmAction()` from lib work */
export function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null);
  useEffect(() => {
    setConfirmImpl(r => new Promise<boolean>(resolve => setReq({ ...r, resolve })));
    return () => setConfirmImpl(null);
  }, []);
  if (!req) return null;
  return <ConfirmDialog req={req} onDone={b => { req.resolve(b); setReq(null); }} />;
}
