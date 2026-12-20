export type PersonAppearanceKind = 'guest' | 'hosted';

export type PersonAppearanceCredit = {
  personId: number;
  personIdText: string;
  displayName: string;
  kind: PersonAppearanceKind;
};

export type PersonAppearanceItem = {
  itemId: number;
  pubDateMs: number;
  credits: PersonAppearanceCredit[];
};

export type PersonNotificationSubscription = {
  accountId: number;
  personId: number;
  notifyForHostedShows: boolean;
};

export type PersonAppearancePerson = {
  personId: number;
  personIdText: string;
  displayName: string;
};

export type PersonAppearanceSelection = {
  accountId: number;
  itemId: number;
  people: PersonAppearancePerson[];
};

/**
 * One person alert per account: the newest item with someone they follow and allow.
 * A covered account is left out of every item. Hosted credits send only when Their Shows is on.
 */
export function selectPersonAppearanceNotifications(params: {
  items: PersonAppearanceItem[];
  subscriptions: PersonNotificationSubscription[];
  coveredAccountIds: ReadonlySet<number>;
}): PersonAppearanceSelection[] {
  const itemsNewestFirst = [...params.items].sort((left, right) => {
    if (right.pubDateMs !== left.pubDateMs) {
      return right.pubDateMs - left.pubDateMs;
    }
    return right.itemId - left.itemId;
  });
  const subscriptionsByAccount = new Map<number, PersonNotificationSubscription[]>();
  for (const subscription of params.subscriptions) {
    if (params.coveredAccountIds.has(subscription.accountId)) {
      continue;
    }
    const list = subscriptionsByAccount.get(subscription.accountId) ?? [];
    list.push(subscription);
    subscriptionsByAccount.set(subscription.accountId, list);
  }

  const selections: PersonAppearanceSelection[] = [];
  for (const [accountId, subscriptions] of subscriptionsByAccount) {
    const byPerson = new Map(
      subscriptions.map((subscription) => [subscription.personId, subscription])
    );
    for (const item of itemsNewestFirst) {
      const matches = item.credits.filter((credit) => {
        const subscription = byPerson.get(credit.personId);
        if (subscription === undefined) {
          return false;
        }
        if (credit.kind === 'guest') {
          return true;
        }
        return subscription.notifyForHostedShows;
      });
      if (matches.length === 0) {
        continue;
      }
      const people = [...matches]
        .sort((left, right) => {
          const byName = left.displayName.localeCompare(right.displayName);
          if (byName !== 0) {
            return byName;
          }
          return left.personId - right.personId;
        })
        .map((credit) => ({
          personId: credit.personId,
          personIdText: credit.personIdText,
          displayName: credit.displayName,
        }));
      selections.push({ accountId, itemId: item.itemId, people });
      break;
    }
  }
  return selections;
}

const AND_WORD: Record<string, { and: string; other: string; others: string }> = {
  da: { and: 'og', other: 'anden', others: 'andre' },
  de: { and: 'und', other: 'weiterer', others: 'weitere' },
  'el-GR': { and: 'και', other: 'ακόμη', others: 'ακόμη' },
  'en-US': { and: 'and', other: 'other', others: 'others' },
  es: { and: 'y', other: 'más', others: 'más' },
  fr: { and: 'et', other: 'autre', others: 'autres' },
  ia: { and: 'e', other: 'altere', others: 'alteres' },
  it: { and: 'e', other: 'altro', others: 'altri' },
  ja: { and: 'と', other: '他', others: '他' },
  lt: { and: 'ir', other: 'kitas', others: 'kiti' },
  nb: { and: 'og', other: 'annen', others: 'andre' },
  nl: { and: 'en', other: 'andere', others: 'anderen' },
  oc: { and: 'e', other: 'autre', others: 'autres' },
  pt: { and: 'e', other: 'outro', others: 'outros' },
  'pt-BR': { and: 'e', other: 'outro', others: 'outros' },
  ru: { and: 'и', other: 'другой', others: 'других' },
  sv: { and: 'och', other: 'annan', others: 'andra' },
  ta: { and: 'மற்றும்', other: 'மற்றொரு', others: 'மற்றவர்கள்' },
  tr: { and: 've', other: 'diğer', others: 'diğer' },
};

function appearanceWords(locale: string): { and: string; other: string; others: string } {
  return AND_WORD[locale] ?? AND_WORD['en-US'] ?? { and: 'and', other: 'other', others: 'others' };
}

/** Up to three names, then the rest as a count. */
export function joinPersonAppearanceNames(names: string[], locale: string): string {
  const words = appearanceWords(locale);
  if (names.length === 0) {
    return '';
  }
  if (names.length === 1) {
    return names[0] ?? '';
  }
  if (names.length === 2) {
    return `${names[0]} ${words.and} ${names[1]}`;
  }
  if (names.length === 3) {
    return `${names[0]}, ${names[1]}, ${words.and} ${names[2]}`;
  }
  const rest = names.length - 3;
  const restWord = rest === 1 ? words.other : words.others;
  return `${names[0]}, ${names[1]}, ${names[2]}, ${words.and} ${rest} ${restWord}`;
}

/** "{names} appeared on {item}." in the account locale, with an English sentence otherwise. */
export function formatPersonAppearanceTitle(
  names: string[],
  itemTitle: string,
  locale: string
): string {
  const joined = joinPersonAppearanceNames(names, locale);
  const many = names.length !== 1;
  if (locale === 'es') {
    const verb = many ? 'aparecieron' : 'apareció';
    return `${joined} ${verb} en ${itemTitle}.`;
  }
  if (locale === 'fr') {
    const verb = many ? 'apparaissent' : 'apparaît';
    return `${joined} ${verb} dans ${itemTitle}.`;
  }
  if (locale === 'el-GR') {
    const verb = many ? 'εμφανίστηκαν' : 'εμφανίστηκε';
    return `${joined} ${verb} στο ${itemTitle}.`;
  }
  return `${joined} appeared on ${itemTitle}.`;
}
