import { createContext, type ReactNode, useContext } from 'react';

export type ImageUrl = (imageId: string, campaignId?: string | null) => string;

export const defaultImageUrl: ImageUrl = (imageId, campaignId) =>
  `/images/${encodeURIComponent(imageId)}${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ''}`;

const ImageUrlContext = createContext<ImageUrl>(defaultImageUrl);

export function ImageUrlProvider({ imageUrl, children }: { imageUrl: ImageUrl; children: ReactNode }) {
  return <ImageUrlContext.Provider value={imageUrl}>{children}</ImageUrlContext.Provider>;
}

export function useImageUrl(): ImageUrl {
  return useContext(ImageUrlContext);
}

export function useCoverUrl(coverImageId: string | null | undefined): string | null {
  const imageUrl = useImageUrl();

  return coverImageId ? imageUrl(coverImageId) : null;
}
