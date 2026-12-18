import { BOOST_PAYMENT_METHODS, type BoostSurface } from './boostPaymentMethods.js';
import { boostRailLabelKey } from './boostRails.js';

export type BoostsSupportedMethod = {
  methodLabelKey: string;
  railLabelKey: string | null;
};

export const boostsSupportedMethods = (surface: BoostSurface): BoostsSupportedMethod[] => {
  const methods: BoostsSupportedMethod[] = [];
  for (const method of BOOST_PAYMENT_METHODS) {
    if (!method.surfaces.includes(surface)) {
      continue;
    }
    methods.push({
      methodLabelKey: method.labelKey,
      railLabelKey: boostRailLabelKey(method.rail),
    });
  }
  return methods;
};

export const boostsSupportedMethodsText = (
  surface: BoostSurface,
  translate: (key: string) => string
): string =>
  boostsSupportedMethods(surface)
    .map((method) => {
      const methodLabel = translate(method.methodLabelKey);
      if (method.railLabelKey === null) {
        return methodLabel;
      }
      return `${translate(method.railLabelKey)} (${methodLabel})`;
    })
    .join(', ');
