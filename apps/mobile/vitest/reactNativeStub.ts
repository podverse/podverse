type StyleMap = Record<string, object>;

export const StyleSheet = {
  create<T extends StyleMap>(styles: T): T {
    return styles;
  },
  hairlineWidth: 1,
};

export function useWindowDimensions(): {
  fontScale: number;
  height: number;
  scale: number;
  width: number;
} {
  return { fontScale: 1, height: 0, scale: 1, width: 0 };
}
