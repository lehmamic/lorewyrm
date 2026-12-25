import { PrintMarkInk, PrintMarkRoot } from './print-mark.styled';
import { PrintMarkFill } from './print-mark-fill';
import { PrintMarkShape } from './print-mark-shape';

export type PrintMarkProps = {
  shape?: PrintMarkShape;
  fill?: PrintMarkFill;
  label?: string;
};

const outlines = {
  [PrintMarkShape.Circle]: <circle cx="8" cy="8" r="5" strokeWidth="1.5" />,
  [PrintMarkShape.Diamond]: <path d="M8 1.5L14.5 8L8 14.5L1.5 8Z" strokeWidth="1.5" />,
  [PrintMarkShape.Square]: <rect x="3" y="3" width="10" height="10" rx="1" strokeWidth="1.5" />,
};

const inks = {
  [PrintMarkFill.Empty]: null,
  [PrintMarkFill.Half]: <path d="M8 3A5 5 0 0 0 8 13Z" />,
  [PrintMarkFill.Full]: <circle cx="8" cy="8" r="3.5" />,
  [PrintMarkFill.Double]: <circle cx="8" cy="8" r="3.5" />,
};

export function PrintMark({ shape = PrintMarkShape.Circle, fill = PrintMarkFill.Empty, label }: PrintMarkProps) {
  return (
    <PrintMarkRoot
      viewBox="0 0 16 16"
      data-fill={fill}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {outlines[shape]}
      {fill === PrintMarkFill.Double && <circle cx="8" cy="8" r="7.25" strokeWidth="1" />}
      <PrintMarkInk>{inks[fill]}</PrintMarkInk>
    </PrintMarkRoot>
  );
}
