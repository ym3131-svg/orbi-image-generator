export type DisplayImageDimensions = {
  width: number;
  height: number;
};

export function measureDisplayImageSize(
  src: string,
): Promise<DisplayImageDimensions | null> {
  if (typeof window === "undefined") return Promise.resolve(null);

  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => {
      resolve({
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}
