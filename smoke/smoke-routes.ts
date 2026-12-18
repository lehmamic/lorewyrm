import { smokeIds } from './smoke-graphql';

export const signedInRoutes = [
  '/',
  '/campaigns',
  '/campaigns/new',
  `/campaigns/${smokeIds.campaign}`,
  `/campaigns/${smokeIds.campaign}/settings`,
  '/worlds',
  '/worlds/new',
  `/worlds/${smokeIds.world}`,
  `/worlds/${smokeIds.world}/settings`,
  `/worlds/${smokeIds.world}/wiki`,
  `/worlds/${smokeIds.world}/wiki/${smokeIds.wikiArticle}`,
  '/settings/books',
  `/campaigns/${smokeIds.campaign}/articles`,
  `/campaigns/${smokeIds.campaign}/articles/${smokeIds.wikiArticle}`,
];

export const smokeUser = {
  subject: 'smoke-user',
  displayName: 'Smoke Test',
  email: 'smoke@example.com',
};
