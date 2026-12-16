**Cursor model:** Cursor Grok 4.7 · **Reasoning:** medium

# 120 — Catalog copy for payment methods

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject also includes `#770`, because this change adds the NWC connect-screen strings. Example: `Add boost payment method copy for #786, #770`. [#705](https://github.com/podverse/podverse/issues/705) is superseded. Do not open another issue.

## Rows

R13, R18, R31, R33, R72, R74, R75, R86

R13: the green status word is `value.payment_methods.status.connected` (`Connected`). The dot is areas J and K. This plan does not add a third Connected string.

R18: this prompt stays Cursor Grok 4.7 · medium.

R31: do not edit `accessTier.ts`, `evaluateFeatureAccess`, or membership gate copy. Do not look for #787. Login body copy stays the existing `authentication.login_required` key.

R33: this plan does not change when #787 lands.

R72: chip and settings status words are `Connected`, `Not Connected`, and `Reconnect`, plus the checking sentence.

R74: one shared sentence, `value.payment_methods.rail_not_available`.

R75: one shared sentence, `value.payment_methods.skip_label`.

R86: one shared sentence, `value.payment_methods.keysend_warning`.

## Runs after

none

The strings are fixed below. Plans 43, 44, 45, 55, 60, 70, 80, 90, 100, and 110 call these keys and do not edit these files.

## Files

- `packages/i18n-catalog/consumer/originals/en-US.json`
- `packages/i18n-catalog/consumer/originals/es.json`
- `packages/i18n-catalog/consumer/originals/fr.json`
- `packages/i18n-catalog/consumer/originals/el-GR.json`
- `packages/i18n-catalog/consumer/overrides/es.json`
- `packages/i18n-catalog/consumer/overrides/fr.json`
- `packages/i18n-catalog/consumer/overrides/el-GR.json`

Copy is written only in the four originals. The three override files gain empty slots from `npm run i18n:compile`, and nothing else. Do not create `consumer/overrides/en-US.json`. Do not edit `shared`, `management`, `mobile`, or `overrides` by hand. Do not edit `compiled/` or `apps/*/i18n/compiled/`.

Search the key prefix and insert beside the sibling named below. Do not rewrite a catalog file.

## Tests

No new unit test, API integration test, Playwright spec, or Maestro flow. These files are catalog data. Screens already name the keys.

From the repo root, after the originals are saved, run:

```bash
npm run i18n:compile
npm run i18n:validate
```

`i18n:validate` checks that es, fr, and el-GR originals have the same leaf paths as en-US, that the three consumer override files have those paths, and that no new path collides with `shared` or `mobile`.

If the compile diff changes a non-empty override, or changes a file outside the three consumer override paths above, revert that part and stop. Every new override leaf stays `""`.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Payment method copy

- Surfaces: web, mobile
- Change: Boost, Value for Value settings, and wallet connect show connection status, setup actions, and wallet errors in English, Spanish, French, and Greek.
- Who notices: a listener sending a boost or connecting a wallet
- Operator steps: none
```

## What this change does

Add the catalog keys plans 43, 44, 45, 55, 60, 70, 80, 90, 100, and 110 already call. Layer is `consumer`. Web and mobile both load that layer. Do not put these keys in `mobile/` or `shared/`.

Grep each path before inserting. None of them exist in the consumer originals today. `value` exists. `value.nwc` and `value.payment_methods` do not. `value_for_value_agreement` does not.

Screens use a root translator for `value.*` keys (`t('value.payment_methods.status.connected')`). The agreement screen uses `useTranslations('value_for_value_agreement')` for `title`, `yes`, `no`, `how_it_works`, `load_error`, `error`, and `retry`. The agreement object is a top-level sibling of `taste_profile`. Do not nest it under `value`.

English labels and buttons are title case. English sentences are sentence case. Spanish, French, and Greek use each language's own capitalization. Do not copy English title case into those three files.

Keep `{count}` in `value.nwc.balance_sats` in every locale. Do not turn it into an ICU plural. Leave `value.boost_messages.currency_minor_units.satoshis` as it is. No `{brand_name}`. No next-intl rich tags. `WebLN`, `NWC`, `Alby Hub`, `Lightning`, and `sats` stay those spellings in every locale.

Wallet words follow the existing mobile `v4v.alby` strings: Spanish `billetera`, French `portefeuille`, Greek `πορτοφόλι`. The feature name in translated sentences follows `media_player.value_for_value`: Spanish `Valor por valor`, French `Valeur pour valeur`, Greek `Αξία για αξία`. Do not leave the English words `Value for Value` in es, fr, or el-GR.

## Where to insert

Inside `value`, after `your_name` and before the object's closing brace. Anchors:

- en-US: `"your_name": "Your Name"`
- es: `"your_name": "Tu nombre"`
- fr: `"your_name": "Votre nom"`
- el-GR: `"your_name": "Το όνομά σου"`

Add a comma after that line. Insert `nwc`, then `payment_methods`, at the same indent as `your_name`.

The agreement object goes after the `taste_profile` object and before `"misc"`. Anchors, each unique to that locale's `taste_profile.action_error` line:

- en-US: `Could not update your Taste Profile. Please try again.`
- es: `No se pudo actualizar tu perfil de gustos. Inténtalo de nuevo.`
- fr: `Impossible de mettre à jour votre profil de goûts. Veuillez réessayer.`
- el-GR: `Δεν ήταν δυνατή η ενημέρωση του προφίλ γούστου σας. Δοκιμάστε ξανά.`

There is a later top-level `action_error`. Do not use that one. Insert before the `"misc"` that follows `taste_profile`.

## Wording settled here

`value.payment_methods.rail_not_available` is `Sending with this payment type is not available yet.` Plan 100 wrote `Sending on this payment type is not available yet.` Both surfaces share this key. Use `with`.

`value.payment_methods.skip_label` is `Lightning payment is skipped on this build.` Plan 110 wrote `Payment is skipped on this build.` The flag skips Lightning only. Use the Lightning sentence on both surfaces.

`value.payment_methods.status.connected` and `value.nwc.status_connected` are both the English word `Connected`. Keep both keys. The chip, the website settings page, and the phone setup screen call the first. The NWC connect screen calls the second. Do not add another Connected key. Do not point either call at `v4v.status_connected` or `v4v.alby.*`.

`value.payment_methods.status.reconnect`, `value.payment_methods.action.reconnect`, and `value.nwc.reconnect` all say `Reconnect`. Keep all three. `value.payment_methods.action.disconnect` is the website WebLN button. `value.nwc.disconnect` is the NWC screen button. Keep both.

## en-US, inside `value`

```json
"nwc": {
  "title": "Lightning Wallet",
  "connect": "Connect a Wallet",
  "reconnect": "Reconnect",
  "paste_label": "Connection String",
  "paste_placeholder": "Paste the string from the wallet",
  "paste_action": "Connect",
  "hub": "Alby Hub",
  "waiting": "Waiting for the wallet to approve.",
  "checking": "Checking the wallet.",
  "build_unavailable": "Value for Value is not available on this build.",
  "unavailable": "No wallet opened. Paste a connection string instead.",
  "invalid": "That connection string could not be read.",
  "timed_out": "The wallet did not respond. Try again.",
  "failed": "Could not connect. Try again.",
  "encryption_unsupported": "This wallet's encryption is not supported.",
  "disconnect": "Disconnect",
  "disconnect_title": "Disconnect Wallet",
  "disconnect_confirm": "Disconnect this wallet on this device? You can also revoke it in the wallet.",
  "status_connected": "Connected",
  "balance": "Balance",
  "balance_sats": "{count} sats",
  "balance_unavailable": "Balance is unavailable right now.",
  "lightning_address": "Lightning Address",
  "no_lightning_address": "This wallet has no Lightning Address.",
  "revoked": "The wallet disconnected this app. Connect again.",
  "expired": "The wallet connection expired. Connect again.",
  "budget_exhausted": "The wallet spending limit was reached. Connect again in the wallet.",
  "permission_denied": "The wallet did not allow payments. Connect again.",
  "credential_unreadable": "The saved wallet could not be read. Connect again."
},
"payment_methods": {
  "methods_label": "Payment Method",
  "rail_not_available": "Sending with this payment type is not available yet.",
  "skip_label": "Lightning payment is skipped on this build.",
  "draft_error": "Could not reopen the boost. Open it again from the show.",
  "back_to_boost": "Back to Boost",
  "default_error": "Could not save the default wallet. Try again.",
  "keysend_warning": "This wallet cannot pay node addresses. Lightning Address recipients can still be paid.",
  "webln": {
    "label": "WebLN",
    "unavailable": "No browser wallet is available. Install one, then try again.",
    "permission_denied": "The browser wallet did not allow payments. Connect again.",
    "timed_out": "The browser wallet did not respond. Try again.",
    "failed": "Could not connect. Try again.",
    "disconnect_confirm": "Disconnect this browser wallet on this device? The browser may still allow this site."
  },
  "nwc": {
    "label": "NWC"
  },
  "status": {
    "connected": "Connected",
    "not_connected": "Not Connected",
    "reconnect": "Reconnect",
    "checking": "Checking the wallet.",
    "unavailable": "This payment method is not available here."
  },
  "action": {
    "set_up": "Set Up",
    "reconnect": "Reconnect",
    "disconnect": "Disconnect",
    "set_default": "Set as Default",
    "default": "Default"
  },
  "agreement": {
    "accepted": "You accepted the current Value for Value agreement.",
    "declined": "You have not accepted the current Value for Value agreement.",
    "review": "Review Agreement"
  }
}
```

## en-US, top-level, before `misc`

```json
"value_for_value_agreement": {
  "title": "Value for Value",
  "yes": "Yes",
  "no": "No",
  "how_it_works": "How It Works",
  "load_error": "Could not load the agreement. Try again.",
  "error": "Could not save your choice. Try again.",
  "retry": "Try Again"
}
```

## es, same two shapes

`value.nwc` and `value.payment_methods`:

```json
"nwc": {
  "title": "Billetera Lightning",
  "connect": "Conectar una billetera",
  "reconnect": "Reconectar",
  "paste_label": "Cadena de conexión",
  "paste_placeholder": "Pega la cadena de la billetera",
  "paste_action": "Conectar",
  "hub": "Alby Hub",
  "waiting": "Esperando a que la billetera apruebe.",
  "checking": "Comprobando la billetera.",
  "build_unavailable": "Valor por valor no está disponible en esta compilación.",
  "unavailable": "No se abrió ninguna billetera. Pega una cadena de conexión.",
  "invalid": "No se pudo leer esa cadena de conexión.",
  "timed_out": "La billetera no respondió. Inténtalo de nuevo.",
  "failed": "No se pudo conectar. Inténtalo de nuevo.",
  "encryption_unsupported": "El cifrado de esta billetera no es compatible.",
  "disconnect": "Desconectar",
  "disconnect_title": "Desconectar billetera",
  "disconnect_confirm": "¿Desconectar esta billetera en este dispositivo? También puedes revocarla en la billetera.",
  "status_connected": "Conectado",
  "balance": "Saldo",
  "balance_sats": "{count} sats",
  "balance_unavailable": "El saldo no está disponible en este momento.",
  "lightning_address": "Dirección Lightning",
  "no_lightning_address": "Esta billetera no tiene dirección Lightning.",
  "revoked": "La billetera desconectó esta aplicación. Conéctate de nuevo.",
  "expired": "La conexión de la billetera caducó. Conéctate de nuevo.",
  "budget_exhausted": "Se alcanzó el límite de gasto de la billetera. Conéctate de nuevo en la billetera.",
  "permission_denied": "La billetera no permitió los pagos. Conéctate de nuevo.",
  "credential_unreadable": "No se pudo leer la billetera guardada. Conéctate de nuevo."
},
"payment_methods": {
  "methods_label": "Método de pago",
  "rail_not_available": "El envío con este tipo de pago aún no está disponible.",
  "skip_label": "El pago Lightning se omite en esta compilación.",
  "draft_error": "No se pudo volver a abrir el aumento. Ábrelo de nuevo desde el programa.",
  "back_to_boost": "Volver al aumento",
  "default_error": "No se pudo guardar la billetera predeterminada. Inténtalo de nuevo.",
  "keysend_warning": "Esta billetera no puede pagar direcciones de nodo. Los destinatarios con dirección Lightning todavía pueden recibir el pago.",
  "webln": {
    "label": "WebLN",
    "unavailable": "No hay una billetera del navegador disponible. Instala una y vuelve a intentarlo.",
    "permission_denied": "La billetera del navegador no permitió los pagos. Conéctate de nuevo.",
    "timed_out": "La billetera del navegador no respondió. Inténtalo de nuevo.",
    "failed": "No se pudo conectar. Inténtalo de nuevo.",
    "disconnect_confirm": "¿Desconectar esta billetera del navegador en este dispositivo? El navegador puede seguir permitiendo este sitio."
  },
  "nwc": {
    "label": "NWC"
  },
  "status": {
    "connected": "Conectado",
    "not_connected": "No conectado",
    "reconnect": "Reconectar",
    "checking": "Comprobando la billetera.",
    "unavailable": "Este método de pago no está disponible aquí."
  },
  "action": {
    "set_up": "Configurar",
    "reconnect": "Reconectar",
    "disconnect": "Desconectar",
    "set_default": "Establecer como predeterminada",
    "default": "Predeterminada"
  },
  "agreement": {
    "accepted": "Aceptaste el acuerdo actual de valor por valor.",
    "declined": "No has aceptado el acuerdo actual de valor por valor.",
    "review": "Revisar el acuerdo"
  }
}
```

`value_for_value_agreement`:

```json
"value_for_value_agreement": {
  "title": "Valor por valor",
  "yes": "Sí",
  "no": "No",
  "how_it_works": "Cómo funciona",
  "load_error": "No se pudo cargar el acuerdo. Inténtalo de nuevo.",
  "error": "No se pudo guardar tu elección. Inténtalo de nuevo.",
  "retry": "Reintentar"
}
```

## fr, same two shapes

`value.nwc` and `value.payment_methods`:

```json
"nwc": {
  "title": "Portefeuille Lightning",
  "connect": "Connecter un portefeuille",
  "reconnect": "Reconnecter",
  "paste_label": "Chaîne de connexion",
  "paste_placeholder": "Collez la chaîne du portefeuille",
  "paste_action": "Connecter",
  "hub": "Alby Hub",
  "waiting": "En attente de l'approbation du portefeuille.",
  "checking": "Vérification du portefeuille.",
  "build_unavailable": "La valeur pour valeur n'est pas disponible sur cette version.",
  "unavailable": "Aucun portefeuille ne s'est ouvert. Collez une chaîne de connexion à la place.",
  "invalid": "Cette chaîne de connexion n'a pas pu être lue.",
  "timed_out": "Le portefeuille n'a pas répondu. Veuillez réessayer.",
  "failed": "Impossible de se connecter. Veuillez réessayer.",
  "encryption_unsupported": "Le chiffrement de ce portefeuille n'est pas pris en charge.",
  "disconnect": "Déconnecter",
  "disconnect_title": "Déconnecter le portefeuille",
  "disconnect_confirm": "Déconnecter ce portefeuille sur cet appareil ? Vous pouvez aussi le révoquer dans le portefeuille.",
  "status_connected": "Connecté",
  "balance": "Solde",
  "balance_sats": "{count} sats",
  "balance_unavailable": "Le solde est indisponible pour le moment.",
  "lightning_address": "Adresse Lightning",
  "no_lightning_address": "Ce portefeuille n'a pas d'adresse Lightning.",
  "revoked": "Le portefeuille a déconnecté cette application. Connectez-vous à nouveau.",
  "expired": "La connexion du portefeuille a expiré. Connectez-vous à nouveau.",
  "budget_exhausted": "La limite de dépense du portefeuille a été atteinte. Connectez-vous à nouveau dans le portefeuille.",
  "permission_denied": "Le portefeuille n'a pas autorisé les paiements. Connectez-vous à nouveau.",
  "credential_unreadable": "Le portefeuille enregistré n'a pas pu être lu. Connectez-vous à nouveau."
},
"payment_methods": {
  "methods_label": "Mode de paiement",
  "rail_not_available": "L'envoi avec ce type de paiement n'est pas encore disponible.",
  "skip_label": "Le paiement Lightning est ignoré sur cette version.",
  "draft_error": "Impossible de rouvrir l'amplification. Ouvrez-la à nouveau depuis l'émission.",
  "back_to_boost": "Retour à l'amplification",
  "default_error": "Impossible d'enregistrer le portefeuille par défaut. Veuillez réessayer.",
  "keysend_warning": "Ce portefeuille ne peut pas payer les adresses de nœud. Les destinataires avec une adresse Lightning peuvent encore être payés.",
  "webln": {
    "label": "WebLN",
    "unavailable": "Aucun portefeuille de navigateur n'est disponible. Installez-en un, puis réessayez.",
    "permission_denied": "Le portefeuille du navigateur n'a pas autorisé les paiements. Connectez-vous à nouveau.",
    "timed_out": "Le portefeuille du navigateur n'a pas répondu. Veuillez réessayer.",
    "failed": "Impossible de se connecter. Veuillez réessayer.",
    "disconnect_confirm": "Déconnecter ce portefeuille de navigateur sur cet appareil ? Le navigateur peut encore autoriser ce site."
  },
  "nwc": {
    "label": "NWC"
  },
  "status": {
    "connected": "Connecté",
    "not_connected": "Non connecté",
    "reconnect": "Reconnecter",
    "checking": "Vérification du portefeuille.",
    "unavailable": "Ce mode de paiement n'est pas disponible ici."
  },
  "action": {
    "set_up": "Configurer",
    "reconnect": "Reconnecter",
    "disconnect": "Déconnecter",
    "set_default": "Définir par défaut",
    "default": "Par défaut"
  },
  "agreement": {
    "accepted": "Vous avez accepté l'accord actuel de valeur pour valeur.",
    "declined": "Vous n'avez pas accepté l'accord actuel de valeur pour valeur.",
    "review": "Examiner l'accord"
  }
}
```

`value_for_value_agreement`:

```json
"value_for_value_agreement": {
  "title": "Valeur pour valeur",
  "yes": "Oui",
  "no": "Non",
  "how_it_works": "Comment ça marche",
  "load_error": "Impossible de charger l'accord. Veuillez réessayer.",
  "error": "Impossible d'enregistrer votre choix. Veuillez réessayer.",
  "retry": "Réessayer"
}
```

## el-GR, same two shapes

Greek questions end with `;`, matching `taste_profile_consent.opt_out_confirm_title`.

`value.nwc` and `value.payment_methods`:

```json
"nwc": {
  "title": "Πορτοφόλι Lightning",
  "connect": "Σύνδεση πορτοφολιού",
  "reconnect": "Επανασύνδεση",
  "paste_label": "Συμβολοσειρά σύνδεσης",
  "paste_placeholder": "Επικολλήστε τη συμβολοσειρά από το πορτοφόλι",
  "paste_action": "Σύνδεση",
  "hub": "Alby Hub",
  "waiting": "Αναμονή για την έγκριση του πορτοφολιού.",
  "checking": "Έλεγχος του πορτοφολιού.",
  "build_unavailable": "Η αξία για αξία δεν είναι διαθέσιμη σε αυτή την έκδοση.",
  "unavailable": "Δεν άνοιξε πορτοφόλι. Επικολλήστε μια συμβολοσειρά σύνδεσης.",
  "invalid": "Δεν ήταν δυνατή η ανάγνωση αυτής της συμβολοσειράς σύνδεσης.",
  "timed_out": "Το πορτοφόλι δεν απάντησε. Δοκιμάστε ξανά.",
  "failed": "Δεν ήταν δυνατή η σύνδεση. Δοκιμάστε ξανά.",
  "encryption_unsupported": "Η κρυπτογράφηση αυτού του πορτοφολιού δεν υποστηρίζεται.",
  "disconnect": "Αποσύνδεση",
  "disconnect_title": "Αποσύνδεση πορτοφολιού",
  "disconnect_confirm": "Αποσύνδεση αυτού του πορτοφολιού σε αυτή τη συσκευή; Μπορείτε επίσης να το ανακαλέσετε στο πορτοφόλι.",
  "status_connected": "Συνδεδεμένο",
  "balance": "Υπόλοιπο",
  "balance_sats": "{count} sats",
  "balance_unavailable": "Το υπόλοιπο δεν είναι διαθέσιμο αυτή τη στιγμή.",
  "lightning_address": "Διεύθυνση Lightning",
  "no_lightning_address": "Αυτό το πορτοφόλι δεν έχει διεύθυνση Lightning.",
  "revoked": "Το πορτοφόλι αποσύνδεσε αυτή την εφαρμογή. Συνδεθείτε ξανά.",
  "expired": "Η σύνδεση του πορτοφολιού έληξε. Συνδεθείτε ξανά.",
  "budget_exhausted": "Συμπληρώθηκε το όριο δαπανών του πορτοφολιού. Συνδεθείτε ξανά στο πορτοφόλι.",
  "permission_denied": "Το πορτοφόλι δεν επέτρεψε τις πληρωμές. Συνδεθείτε ξανά.",
  "credential_unreadable": "Δεν ήταν δυνατή η ανάγνωση του αποθηκευμένου πορτοφολιού. Συνδεθείτε ξανά."
},
"payment_methods": {
  "methods_label": "Τρόπος πληρωμής",
  "rail_not_available": "Η αποστολή με αυτόν τον τύπο πληρωμής δεν είναι ακόμη διαθέσιμη.",
  "skip_label": "Η πληρωμή Lightning παραλείπεται σε αυτή την έκδοση.",
  "draft_error": "Δεν ήταν δυνατό το άνοιγμα της ενίσχυσης ξανά. Ανοίξτε την ξανά από την εκπομπή.",
  "back_to_boost": "Επιστροφή στην ενίσχυση",
  "default_error": "Δεν ήταν δυνατή η αποθήκευση του προεπιλεγμένου πορτοφολιού. Δοκιμάστε ξανά.",
  "keysend_warning": "Αυτό το πορτοφόλι δεν μπορεί να πληρώσει διευθύνσεις κόμβου. Οι παραλήπτες με διεύθυνση Lightning μπορούν ακόμη να πληρωθούν.",
  "webln": {
    "label": "WebLN",
    "unavailable": "Δεν υπάρχει διαθέσιμο πορτοφόλι προγράμματος περιήγησης. Εγκαταστήστε ένα και δοκιμάστε ξανά.",
    "permission_denied": "Το πορτοφόλι του προγράμματος περιήγησης δεν επέτρεψε τις πληρωμές. Συνδεθείτε ξανά.",
    "timed_out": "Το πορτοφόλι του προγράμματος περιήγησης δεν απάντησε. Δοκιμάστε ξανά.",
    "failed": "Δεν ήταν δυνατή η σύνδεση. Δοκιμάστε ξανά.",
    "disconnect_confirm": "Αποσύνδεση αυτού του πορτοφολιού προγράμματος περιήγησης σε αυτή τη συσκευή; Το πρόγραμμα περιήγησης μπορεί ακόμη να επιτρέπει αυτόν τον ιστότοπο."
  },
  "nwc": {
    "label": "NWC"
  },
  "status": {
    "connected": "Συνδεδεμένο",
    "not_connected": "Μη συνδεδεμένο",
    "reconnect": "Επανασύνδεση",
    "checking": "Έλεγχος του πορτοφολιού.",
    "unavailable": "Αυτή η μέθοδος πληρωμής δεν είναι διαθέσιμη εδώ."
  },
  "action": {
    "set_up": "Ρύθμιση",
    "reconnect": "Επανασύνδεση",
    "disconnect": "Αποσύνδεση",
    "set_default": "Ορισμός ως προεπιλογή",
    "default": "Προεπιλογή"
  },
  "agreement": {
    "accepted": "Αποδεχτήκατε την τρέχουσα συμφωνία αξίας για αξία.",
    "declined": "Δεν έχετε αποδεχτεί την τρέχουσα συμφωνία αξίας για αξία.",
    "review": "Έλεγχος συμφωνίας"
  }
}
```

`value_for_value_agreement`:

```json
"value_for_value_agreement": {
  "title": "Αξία για αξία",
  "yes": "Ναι",
  "no": "Όχι",
  "how_it_works": "Πώς λειτουργεί",
  "load_error": "Δεν ήταν δυνατή η φόρτωση της συμφωνίας. Δοκιμάστε ξανά.",
  "error": "Δεν ήταν δυνατή η αποθήκευση της επιλογής σας. Δοκιμάστε ξανά.",
  "retry": "Δοκιμάστε ξανά"
}
```

Match the indent of the surrounding file (two spaces per level). The fragments above are the objects, not a full file. After insertion, each originals file must still parse as one JSON object.

## Keys that already exist

Do not add or edit these. Callers already use them:

- `authentication.login_required` — `Log in to use this feature.`
- `authentication.login`
- `instructions.login_required`
- `misc.close`
- `misc.loading`
- `errors.generic`
- `media_player.value_for_value`
- `value.types.lightning.label`
- `value.boost` and the other keys already inside `value`

Do not change `value.boost_messages.login_required_to_send_boosts`. It already matches the generic login sentence.

## Keys to leave out

Agreement paragraphs stay in `apps/api/legal/value-for-value-agreement/*.md` (plan 43). Do not copy that prose into the catalog.

Do not add catalog keys for these English `Error` messages. The boost form shows `error.message`:

- `Lightning invoice could not be read.`
- `Lightning invoice amount does not match the payment.`
- `Lightning invoice has expired.`
- `NWC keysend is not available.`
- `WebLN keysend is not available.`
- `The wallet refused this connection.`
- `The wallet spending limit was reached.`
- `The wallet connection expired.`
- `The wallet did not allow this payment.`
- `The wallet could not complete this payment.`

The connect screen's own sentences (`value.nwc.revoked`, `value.nwc.expired`, and the rest of the `value.nwc` object above) are separate. Add those. Do not reuse them as the payment `Error` text.

Do not reuse `v4v.alby.*` or `v4v.status_connected`.

## Out of scope

App screens, the agreement Markdown, `accessTier.ts`, NWC modules, and every catalog file outside the four originals plus the empty slots compile adds in the three consumer override files. Do not edit `00-SUMMARY.md`.
