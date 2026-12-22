import { useLingui } from '@lingui/react/macro';

import { Button, ButtonVariant, ControlSize, Logo, LogoSize, VisuallyHidden } from '@lorewyrm/design-system';

import { SignInCard, SignInRoot, SignInText, SignInTitle } from './sign-in-page.styled';

type SignInPageProps = {
  title: string;
  isLoading: boolean;
  onSignIn: () => void;
};

export function SignInPage({ title, isLoading, onSignIn }: SignInPageProps) {
  const { t } = useLingui();

  return (
    <SignInRoot>
      <SignInCard>
        <SignInTitle>
          <Logo size={LogoSize.Large} />
          <VisuallyHidden>{title}</VisuallyHidden>
        </SignInTitle>
        <SignInText>{t`Plan campaigns, build worlds and run your sessions.`}</SignInText>
        <Button variant={ButtonVariant.Primary} size={ControlSize.Large} isLoading={isLoading} onClick={onSignIn}>
          {t`Sign in`}
        </Button>
      </SignInCard>
    </SignInRoot>
  );
}
