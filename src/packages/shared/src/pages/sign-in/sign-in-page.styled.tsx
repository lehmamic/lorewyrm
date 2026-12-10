import { styled } from 'next-yak';

export const SignInRoot = styled.main`
  display: grid;
  place-items: center;
  min-height: 100dvh;
  padding: var(--space-6);
`;

export const SignInCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-5);
  width: min(100%, var(--dialog-width-sm));
  padding: var(--space-10) var(--space-8);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-xl);
  background: var(--surface);
  box-shadow: var(--shadow-lg);
  text-align: center;
`;

export const SignInTitle = styled.h1`
  margin: 0;
`;

export const SignInText = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
`;
