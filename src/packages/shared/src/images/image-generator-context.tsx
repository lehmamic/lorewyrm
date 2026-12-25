import { type ComponentType, createContext, type ReactNode, useContext } from 'react';

export type GeneratedPicture = { file: File; url: string };

export type ImageGeneratorProps = {
  shape: 'square' | 'wide';
  initialPrompt: string;
  initialPicture?: GeneratedPicture;
  onAccept: (picture: GeneratedPicture, prompt: string) => void;
  onClose: () => void;
};

export type ImageGenerator = ComponentType<ImageGeneratorProps>;

const ImageGeneratorContext = createContext<ImageGenerator | undefined>(undefined);

export function ImageGeneratorProvider({
  imageGenerator,
  children,
}: {
  imageGenerator: ImageGenerator | undefined;
  children: ReactNode;
}) {
  return <ImageGeneratorContext.Provider value={imageGenerator}>{children}</ImageGeneratorContext.Provider>;
}

export function useImageGenerator(): ImageGenerator | undefined {
  return useContext(ImageGeneratorContext);
}
