**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

## Rows

R1, R2, R3, R64, R67

## Runs after

none

## Files

packages/i18n-catalog/consumer/originals/en-US.json
packages/i18n-catalog/consumer/originals/es.json
packages/i18n-catalog/consumer/originals/fr.json
packages/i18n-catalog/consumer/originals/el-GR.json
packages/i18n-catalog/consumer/overrides/en-US.json
packages/i18n-catalog/consumer/overrides/es.json
packages/i18n-catalog/consumer/overrides/fr.json
packages/i18n-catalog/consumer/overrides/el-GR.json

## Tests

No new unit test, API integration test, Playwright spec, or Maestro flow. From the repo root, run `npm run i18n:compile`, then `npm run i18n:validate`. Plan 31 asserts the column headers, More info, and the row labels. Plan 42 and plan 90 assert `Remove from History` and render `features.queue.membership_banner`. Plan 85 calls the sign-in offer keys. Plans 50 and 70 call `membership.feature_premium_only_explanation` and `membership.membership_expired`.

## Release scratchpad

## Decided membership and sign-in strings

- Surfaces: web, mobile
- Change: The lapsed comparison table gets column headers Expired membership and Active membership, a More info label, and fourteen row labels. Queue and history show one banner: you can play and remove what is already there, and adding resumes when you renew Premium. The lapsed dialog stays "Your membership has expired." The never-member dialog says this feature needs a membership. History gains Remove from History. The phone sign-in offer gets its titles, Clear, Select, the remaining counter, Add, and the load error. Log in to use this feature stays the sign-in sentence, with no membership wording. Boosting is not in this set.
- Who notices: a signed-in person whose Trial or Premium has expired, on the renew banner, the comparison table, and queue or history; a signed-in person with no membership who taps a membership-only action; a person removing a history row; a person signing in on the phone when the phone has local subscriptions or signed-out feeds to offer.
- Operator steps: none

## Issue

[#787](https://github.com/podverse/podverse/issues/787)

## Catalog edits only

Edit the four consumer originals. Search the sibling key, then insert with a small replace. Do not rewrite a catalog file. Do not edit `shared`, `management`, or `mobile`. Do not edit `overrides/` by hand. After the originals match, run `npm run i18n:compile` from the repo root. That writes empty-string slots for the new keys into the four consumer override files. Leave every new override value as `""`. Compiled output is gitignored. Then run `npm run i18n:validate`.

Placeholders use single braces. The counter is `{count}`, the same shape as `features.playlist.item_count`. Do not write `{{count}}`. Plan 85 already passes `{ count }` at the call site. Do not edit that call site.

Add `features.queue.membership_banner`. Replace `membership.feature_premium_only_explanation`. Do not change `membership.membership_expired`. Do not change the other keys under **Leave these keys**.

## Log in to use this feature (R64)

Do not add a boost string. Do not edit boost screens. Do not edit `authentication.login_required`. Its English is already `Log in to use this feature.` The same sentence is already `features.queue.login_prompt` and `features.history.login_prompt`. [#786](https://github.com/podverse/podverse/issues/786) uses that sentence and no membership wording. This set does not build boosting.

## Leave these keys

Do not change the English or the translations.

| Key | English now |
| --- | --- |
| `authentication.login_required` | Log in to use this feature. |
| `membership.gate.title_expired` | Membership Expired |
| `membership.membership_expired` | Your membership has expired. |
| `membership.extend_my_membership` | Extend Membership |
| `membership.premium_required` | Premium Required |
| `membership.cta_upgrade_text` | Upgrade to Premium |
| `membership.directory_add_by_rss_trial_blocked` | the existing mail sentence |
| `settings.developer.membership_required` | API Keys Require a Membership |
| `settings.developer.membership_required_body` | Buy a membership to create an API key. |

`extend_my_membership` and `cta_upgrade_text` are also the membership page and the expiry banner. A different gate button would be a new key plus a call-site edit, and this plan does not add one.

`membership.membership_expired` stays `Your membership has expired.` in en-US, and stays the current sentence in es, fr, and el-GR. That string is the lapsed dialog and the website expiry banner. Do not replace it. The lapsed title stays `membership.gate.title_expired` (`Membership Expired`). The lapsed button stays `membership.extend_my_membership` (`Extend Membership`).

## Where to insert

In each locale, `features.queue` ends with `login_prompt`, and the next object is `features.history`. Add `membership_banner` after that `login_prompt`. Do not add it after the other `login_prompt` keys.

In each locale, `features.history` starts with a `history` key. Add `remove_from_history` as the next key.

`features.history` is followed by `features.playlist`. Insert `features.sign_in_offer` between those two objects. Do not edit the other `history` keys under settings.

Inside `membership`, the `gate` object is followed by `manage` (the object that contains `manage_membership`). Insert `membership.lapsed_comparison` between them. The page title and the phone stack title stay `column_expired`. Do not add a title key.

## Lapsed comparison

Write these three exactly in English. Do not title-case them. `More info` stays with a lowercase second word.

| Key | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| `membership.lapsed_comparison.column_expired` | Expired membership | Membresía caducada | Abonnement expiré | Ληγμένη συνδρομή |
| `membership.lapsed_comparison.column_active` | Active membership | Membresía activa | Abonnement actif | Ενεργή συνδρομή |
| `membership.lapsed_comparison.more_info` | More info | Más información | Plus d'infos | Περισσότερα |

Row labels. Web calls `lapsed_comparison.rows.<id>` on the `membership` namespace. Mobile calls the full key. English is title case. The other locales follow the existing `membership.comparison` wording where that row already exists, and each language's own capitalization everywhere else.

| id | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| subscribe | Subscribe to Podcasts | Suscribirse a podcasts | S'abonner à des podcasts | Συνδρομή σε podcast |
| follows | Follow People, Playlists, and Profiles | Seguir personas, listas y perfiles | Suivre des personnes, des listes et des profils | Ακολούθηση ατόμων, λιστών και προφίλ |
| downloads | Download Episodes | Descargar episodios | Télécharger des épisodes | Λήψη επεισοδίων |
| queue_keep | See, Play, and Remove Queue and History | Ver, reproducir y quitar la cola y el historial | Voir, lire et retirer la file et l'historique | Προβολή, αναπαραγωγή και αφαίρεση ουράς και ιστορικού |
| add_by_rss_phone | Add by RSS on the Phone | Agregar por RSS en el teléfono | Ajouter par RSS sur le téléphone | Προσθήκη μέσω RSS στο τηλέφωνο |
| queue_add | Add to Queue and History | Agregar a la cola y al historial | Ajouter à la file et à l'historique | Προσθήκη στην ουρά και στο ιστορικό |
| mark_played | Mark Episodes as Played | Marcar episodios como reproducidos | Marquer les épisodes comme lus | Σήμανση επεισοδίων ως αναπαραγμένα |
| listening_sync | Listening Across Devices | Escuchar en varios dispositivos | Écoute sur plusieurs appareils | Ακρόαση σε πολλές συσκευές |
| add_by_rss_web | Add and Refresh Feeds on the Website | Agregar y actualizar feeds en el sitio web | Ajouter et actualiser des flux sur le site | Προσθήκη και ανανέωση ροών στον ιστότοπο |
| playlists | Create and Edit Playlists | Crear y editar listas | Créer et modifier des playlists | Δημιουργία και επεξεργασία λιστών |
| clips | Create and Edit Clips | Crear y editar clips | Créer et modifier des extraits | Δημιουργία και επεξεργασία κλιπ |
| notifications | Notifications | Notificaciones | Notifications | Ειδοποιήσεις |
| auto_download | Auto-Download | Descarga automática | Téléchargement automatique | Αυτόματη λήψη |
| api_keys | Developer API Keys | Claves de API para desarrolladores | Clés d'API pour les développeurs | Κλειδιά API για προγραμματιστές |

Reuse, do not add: `membership.feature`, `misc.available`, `membership.coming_soon`.

## History remove

| Key | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| `features.history.remove_from_history` | Remove from History | Eliminar del historial | Retirer de l'historique | Αφαίρεση από το ιστορικό |

Same shape as `features.queue.remove_from_queue` (`Remove from Queue` / `Eliminar de la cola` / `Retirer de la file d'attente` / `Αφαίρεση από την ουρά`). Do not add a second remove label. Do not add a success string.

## Sign-in offer

English labels are title case. The counter and the load error are sentences. `add_by_rss_title` in the other locales copies the existing `features.add_by_rss.label` in that file (`Agregar por RSS`, `Ajouter par RSS`, `Προσθήκη μέσω RSS`).

| Key | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| `features.sign_in_offer.subscriptions_title` | Add Subscriptions | Añadir suscripciones | Ajouter des abonnements | Προσθήκη συνδρομών |
| `features.sign_in_offer.add_by_rss_title` | Add by RSS | Agregar por RSS | Ajouter par RSS | Προσθήκη μέσω RSS |
| `features.sign_in_offer.clear` | Clear | Borrar | Effacer | Εκκαθάριση |
| `features.sign_in_offer.select` | Select | Seleccionar | Sélectionner | Επιλογή |
| `features.sign_in_offer.remaining` | You can select {count} more. | Puedes seleccionar {count} más. | Vous pouvez en sélectionner {count} de plus. | Μπορείτε να επιλέξετε ακόμη {count}. |
| `features.sign_in_offer.add` | Add | Añadir | Ajouter | Προσθήκη |
| `features.sign_in_offer.load_error` | Could not load this list. | No se pudo cargar esta lista. | Impossible de charger cette liste. | Δεν ήταν δυνατή η φόρτωση αυτής της λίστας. |

## Queue and history banner (R67)

One key for the phone and the website. Sentence case. Two sentences. Plans 42 and 90 already call `features.queue.membership_banner`. Do not add a second key.

| Key | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| `features.queue.membership_banner` | You can play and remove what is already here. Adding resumes when you renew your Premium membership. | Puedes reproducir y quitar lo que ya está aquí. Agregar se reanuda cuando renueves tu membresía Premium. | Vous pouvez lire et retirer ce qui est déjà ici. L'ajout reprend lorsque vous renouvelez votre abonnement Premium. | Μπορείτε να αναπαράγετε και να αφαιρέσετε ό,τι υπάρχει ήδη εδώ. Η προσθήκη συνεχίζεται όταν ανανεώσετε τη συνδρομή Premium. |

## Never-member gate (R67)

Replace the value of `membership.feature_premium_only_explanation` in each original. The key stays. Plans 50 and 70 already call it for a signed-in account that is not a member and is not expired. The title stays `membership.premium_required` (`Premium Required`). The button stays `membership.cta_upgrade_text` (`Upgrade to Premium`). The directory-add sentence stays `membership.directory_add_by_rss_trial_blocked`.

The override slots for this key stay `""`. Do not write the new sentence into `overrides/`.

| Key | en-US | es | fr | el-GR |
| --- | --- | --- | --- | --- |
| `membership.feature_premium_only_explanation` | This feature needs a membership. | Esta función necesita una membresía. | Cette fonctionnalité nécessite un abonnement. | Αυτή η δυνατότητα χρειάζεται συνδρομή. |

## Lapsed gate (R67)

Keep the current `membership.membership_expired` value in every locale. English stays `Your membership has expired.` Do not append a renew sentence. Do not copy the API message `Your membership has expired. Renew to use this feature.` into the catalog.

## Out of this plan

Do not edit components, screens, the modal, `membershipGateCopy.ts`, or the API.
