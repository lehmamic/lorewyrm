import type { ComponentProps, ReactNode } from 'react';

import { Avatar } from '../core/avatar';
import { AvatarSize } from '../core/avatar-size';
import {
  MemberControls,
  MemberDetail,
  MemberHeadline,
  MemberIdentity,
  MemberListRoot,
  MemberName,
  MemberRowRoot,
  MemberText,
} from './member-row.styled';

export type MemberListProps = ComponentProps<'ul'> & {
  'aria-label': string;
};

export function MemberList(props: MemberListProps) {
  return <MemberListRoot {...props} />;
}

export type MemberRowProps = {
  name: string;
  detail?: ReactNode;
  badges?: ReactNode;
  controls?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function MemberRow({ name, detail, badges, controls, children, className }: MemberRowProps) {
  return (
    <MemberRowRoot className={className}>
      <MemberIdentity>
        <Avatar name={name} alt="" size={AvatarSize.Medium} />
        <MemberText>
          <MemberHeadline>
            <MemberName translate="no">{name}</MemberName>
            {badges}
          </MemberHeadline>
          {detail && <MemberDetail>{detail}</MemberDetail>}
          {children}
        </MemberText>
      </MemberIdentity>
      {controls && <MemberControls>{controls}</MemberControls>}
    </MemberRowRoot>
  );
}
