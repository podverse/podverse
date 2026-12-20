/**
 * Hermes provides `Intl.NumberFormat`, `DateTimeFormat`, and `Collator`, but not
 * `Intl.PluralRules` or `Intl.RelativeTimeFormat`. The notification time line formats with
 * `Intl.RelativeTimeFormat`, which needs `Intl.PluralRules`. i18next also picks plural forms
 * through `Intl.PluralRules`. Each polyfill installs only when the runtime lacks the API.
 * Locale data covers every `SUPPORTED_LOCALES` language; a language added there needs its
 * data imports here. FormatJS ships no Occitan plural-rules pack, so `./intlPluralRulesOc`
 * registers `one`/`other` for `oc`. `Intl.Locale` is not polyfilled, because
 * `formatRelativeTimeLabel` matches locales by lookup.
 */
import '@formatjs/intl-pluralrules/polyfill.js';
import './intlPluralRulesOc';
import '@formatjs/intl-pluralrules/locale-data/da.js';
import '@formatjs/intl-pluralrules/locale-data/de.js';
import '@formatjs/intl-pluralrules/locale-data/el.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import '@formatjs/intl-pluralrules/locale-data/es.js';
import '@formatjs/intl-pluralrules/locale-data/fr.js';
import '@formatjs/intl-pluralrules/locale-data/ia.js';
import '@formatjs/intl-pluralrules/locale-data/it.js';
import '@formatjs/intl-pluralrules/locale-data/ja.js';
import '@formatjs/intl-pluralrules/locale-data/lt.js';
import '@formatjs/intl-pluralrules/locale-data/nb.js';
import '@formatjs/intl-pluralrules/locale-data/nl.js';
import '@formatjs/intl-pluralrules/locale-data/pt.js';
import '@formatjs/intl-pluralrules/locale-data/ru.js';
import '@formatjs/intl-pluralrules/locale-data/sv.js';
import '@formatjs/intl-pluralrules/locale-data/ta.js';
import '@formatjs/intl-pluralrules/locale-data/tr.js';
import '@formatjs/intl-relativetimeformat/polyfill.js';
import '@formatjs/intl-relativetimeformat/locale-data/da.js';
import '@formatjs/intl-relativetimeformat/locale-data/de.js';
import '@formatjs/intl-relativetimeformat/locale-data/el.js';
import '@formatjs/intl-relativetimeformat/locale-data/en.js';
import '@formatjs/intl-relativetimeformat/locale-data/es.js';
import '@formatjs/intl-relativetimeformat/locale-data/fr.js';
import '@formatjs/intl-relativetimeformat/locale-data/ia.js';
import '@formatjs/intl-relativetimeformat/locale-data/it.js';
import '@formatjs/intl-relativetimeformat/locale-data/ja.js';
import '@formatjs/intl-relativetimeformat/locale-data/lt.js';
import '@formatjs/intl-relativetimeformat/locale-data/nb.js';
import '@formatjs/intl-relativetimeformat/locale-data/nl.js';
import '@formatjs/intl-relativetimeformat/locale-data/oc.js';
import '@formatjs/intl-relativetimeformat/locale-data/pt.js';
import '@formatjs/intl-relativetimeformat/locale-data/ru.js';
import '@formatjs/intl-relativetimeformat/locale-data/sv.js';
import '@formatjs/intl-relativetimeformat/locale-data/ta.js';
import '@formatjs/intl-relativetimeformat/locale-data/tr.js';
