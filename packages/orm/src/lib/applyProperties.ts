export function applyProperties<T extends object>(target: T, source: Partial<T>): T {
  Object.keys(source).forEach((key) => {
    const value = Reflect.get(source, key);
    if (value !== undefined) {
      Reflect.set(target, key, value);
    }
  });
  return target;
}
