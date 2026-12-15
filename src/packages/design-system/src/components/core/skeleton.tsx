import { StyledSkeleton } from './skeleton.styled';
import { SkeletonShape } from './skeleton-shape';

export type SkeletonProps = {
  shape?: SkeletonShape;
  width?: string;
  height?: string;
  className?: string;
};

export function Skeleton({ shape = SkeletonShape.Block, width, height, className }: SkeletonProps) {
  return <StyledSkeleton aria-hidden $shape={shape} $width={width} $height={height} className={className} />;
}
