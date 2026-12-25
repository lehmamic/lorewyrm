import { type PointerEvent, useRef, useState } from 'react';

import { clampShare, cropAreaOf, type CropSize, maxCropZoom, type SquareCrop } from './crop-area';
import {
  CropControl,
  CropControls,
  CropImage,
  CropMask,
  CropperRoot,
  CropRange,
  CropStage,
} from './image-cropper.styled';

export type ImageCropperProps = {
  src: string;
  value: SquareCrop;
  onChange: (crop: SquareCrop) => void;
  zoomLabel: string;
  horizontalLabel: string;
  verticalLabel: string;
  disabled?: boolean;
};

type Drag = { pointerId: number; clientX: number; clientY: number; crop: SquareCrop };

export function ImageCropper({
  src,
  value,
  onChange,
  zoomLabel,
  horizontalLabel,
  verticalLabel,
  disabled,
}: ImageCropperProps) {
  const [loaded, setLoaded] = useState<(CropSize & { src: string }) | null>(null);
  const drag = useRef<Drag | null>(null);
  const size = loaded?.src === src ? loaded : null;
  const area = size && cropAreaOf(size, value);
  const freeWidth = size && area ? size.width - area.side : 0;
  const freeHeight = size && area ? size.height - area.side : 0;

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, crop: value };
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const stageWidth = event.currentTarget.getBoundingClientRect().width;

    if (!start || start.pointerId !== event.pointerId || !area || stageWidth === 0) {
      return;
    }
    const scale = area.side / stageWidth;
    const shifted = (share: number, distance: number, free: number) =>
      free > 0 ? clampShare(share - (distance * scale) / free) : share;

    onChange({
      ...start.crop,
      x: shifted(start.crop.x, event.clientX - start.clientX, freeWidth),
      y: shifted(start.crop.y, event.clientY - start.clientY, freeHeight),
    });
  };

  const endDrag = () => {
    drag.current = null;
  };

  const controls = [
    { key: 'zoom' as const, label: zoomLabel, min: 1, max: maxCropZoom, step: 0.05, isFixed: false },
    { key: 'x' as const, label: horizontalLabel, min: 0, max: 1, step: 0.01, isFixed: freeWidth <= 0 },
    { key: 'y' as const, label: verticalLabel, min: 0, max: 1, step: 0.01, isFixed: freeHeight <= 0 },
  ];

  return (
    <CropperRoot>
      <CropStage
        data-testid="crop-stage"
        onPointerDown={startDrag}
        onPointerMove={move}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <CropImage
          src={src}
          alt=""
          draggable={false}
          onLoad={({ currentTarget }) =>
            setLoaded({ src, width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })
          }
          $width={size && area ? `${(size.width / area.side) * 100}%` : '100%'}
          $left={size && area ? `${(-area.left / area.side) * 100}%` : '0%'}
          $top={size && area ? `${(-area.top / area.side) * 100}%` : '0%'}
        />
        <CropMask aria-hidden />
      </CropStage>
      <CropControls>
        {controls.map(({ key, label, min, max, step, isFixed }) => (
          <CropControl key={key}>
            <span>{label}</span>
            <CropRange
              type="range"
              min={min}
              max={max}
              step={step}
              value={value[key]}
              aria-valuetext={`${Math.round(value[key] * 100)}%`}
              disabled={disabled || !size || isFixed}
              onChange={(event) => onChange({ ...value, [key]: Number(event.target.value) })}
            />
          </CropControl>
        ))}
      </CropControls>
    </CropperRoot>
  );
}
