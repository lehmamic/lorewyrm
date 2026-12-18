import { campaignArticlesImporter } from './campaign-articles-importer.ts';
import { campaignsImporter } from './campaigns-importer.ts';
import type { Importer } from './importer.ts';
import { statblocksImporter } from './statblocks-importer.ts';
import { worldArticlesImporter } from './world-articles-importer.ts';

export const importers: Importer[] = [
  worldArticlesImporter,
  campaignsImporter,
  campaignArticlesImporter,
  statblocksImporter,
];
