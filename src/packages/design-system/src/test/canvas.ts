const letterWidth = 10;

export function installCanvasTestPolyfill() {
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, contextId: string) {
    return contextId === '2d'
      ? {
          canvas: this,
          measureText: (text: string) => ({ width: text.length * letterWidth }),
          fillText: () => {},
          clearRect: () => {},
          drawImage: () => {},
          getImageData: (_x: number, _y: number, width: number, height: number) => ({
            data: new Uint8ClampedArray(Math.trunc(width) * Math.trunc(height) * 4).fill(255),
          }),
        }
      : null;
  } as unknown as HTMLCanvasElement['getContext'];
}
