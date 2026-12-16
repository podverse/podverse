**Cursor model:** Cursor Grok 4.7 · **Reasoning:** high

# 43 — Value for Value agreement draft

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This plan is not the NWC work, so it does not cite #770.

## Rows

R18: this prompt stays Cursor Grok 4.7 · high. It writes four Markdown files and does not add a route.

R21: an agent cannot make this text legally acceptable. The files are a draft. Counsel reviews them before a store build turns Value for Value on.

R31: leave the #787 surface alone. Do not look for #787.

R33: this plan does not change when #787 lands.

R35: the listener accepts this text. The screen chrome ("Yes", "No", "How It Works") is catalog copy for area L. This Markdown is the agreement.

R64: the eligibility section is the sentence in each file. This plan does not add an age number. Counsel replaces that section later and bumps `VALUE_FOR_VALUE_AGREEMENT_VERSION`.

R65: line 1 of each file is the draft mark. Plan 42 strips that exact line before the API serves the Markdown.

## Runs after

none

## Files

- `apps/api/legal/value-for-value-agreement/en-US.md`
- `apps/api/legal/value-for-value-agreement/es.md`
- `apps/api/legal/value-for-value-agreement/fr.md`
- `apps/api/legal/value-for-value-agreement/el-GR.md`

Write each file as the matching block below, including line 1. Leave `{brand_name}` and `{contact_email}` as those tokens. Do not add a digit, a percent, or an age.

`apps/api/Dockerfile` already copies `apps/api/legal/`. Leave the Dockerfile unchanged.

Leave catalogs, boost forms, and the Taste Profile Markdown alone.

## Tests

none in this plan. Plan 42 loads these files and asserts the sentences named below.

Sentences plan 42 looks for, after placeholder replacement:

- English Markdown contains `does not hold the payment`
- Spanish Markdown contains `no retiene el pago`
- French Markdown contains `ne détient pas le paiement`
- Greek Markdown contains `δεν κρατά την πληρωμή`

The served Markdown contains no digit, no `{brand_name}`, no `{contact_email}`, and no `<!--`.

## Release scratchpad

Append this entry to `release-notes/scratchpad/feature-boost-payment-methods.md`. Create that file when it is not there. Leave `release-notes/scratchpad/README.md` alone. When the implementation prompt shares a phase with other prompts, put this entry in the final message instead of writing the file.

```markdown
## Value for Value agreement text

- Surfaces: web, mobile
- Change: The agreement explains that a Value for Value payment is a voluntary gift, that the app does not hold it, and who receives it. The text is a draft until counsel reviews it.
- Who notices: a listener who reads the agreement
- Operator steps: none
```

## Draft mark

Line 1 of every file is exactly:

```text
<!-- Draft pending legal review. Do not treat this text as approved. -->
```

Plan 42 drops a line only when the trimmed line equals that sentence. Keep the sentence on its own line.

The contact sentence is the last line and contains `{contact_email}`. When the contact email is empty, plan 42 drops that line. There is no Contact heading, so an empty email does not leave an empty section.

The eligibility sentence has no number. "The full payment" is the whole gift. Do not write a percent.

## en-US.md

```markdown
<!-- Draft pending legal review. Do not treat this text as approved. -->

Value for Value on {brand_name} lets you send a gift to the people a show lists in its feed. It is optional. You can use {brand_name} without it.

# Who holds the money

{brand_name} does not hold the payment. The payment goes from your wallet to the recipients in the show's feed. {brand_name} does not take a share.

# What the payment is

The payment is a voluntary gift. You cannot reverse it from {brand_name}. It does not unlock a feature, a membership, a badge, or any other thing in {brand_name}.

# Who receives it

The full payment goes to the recipients in the creator's feed. The creator chooses those recipients and any split between them. {brand_name} does not choose them.

# Wallets and relays

The wallet and any relay it uses belong to someone else, not to {brand_name}. Your wallet's own terms apply. {brand_name} does not operate the wallet.

# Public messages

A boost can include a message. That message is public. {brand_name} sends it to a separate MetaBoost server. Do not put a secret in the message.

# Your connection

You keep the connection secret for your wallet. You can revoke it in the wallet. Signing out of {brand_name} removes it from that device. {brand_name} does not store that secret.

# Taxes and the law where you live

You are responsible for taxes and for whether this gift is legal where you live.

# Eligibility

You must meet the age required where you live.

# Refunds

{brand_name} does not refund a Value for Value payment.

Questions about this explanation: {contact_email}
```

## es.md

```markdown
<!-- Draft pending legal review. Do not treat this text as approved. -->

Value for Value en {brand_name} le permite enviar un regalo a las personas que un programa indica en su feed. Es opcional. Puede usar {brand_name} sin esto.

# Quién tiene el dinero

{brand_name} no retiene el pago. El pago va de su monedero a los destinatarios en el feed del programa. {brand_name} no se queda con una parte.

# Qué es el pago

El pago es un regalo voluntario. No puede anularlo desde {brand_name}. No desbloquea una función, una membresía, una insignia, ni ninguna otra cosa en {brand_name}.

# Quién lo recibe

El pago completo va a los destinatarios en el feed del creador. El creador elige a esos destinatarios y cualquier reparto entre ellos. {brand_name} no los elige.

# Monederos y relays

El monedero y cualquier relay que use pertenecen a otra persona, no a {brand_name}. Se aplican los términos de su monedero. {brand_name} no opera el monedero.

# Mensajes públicos

Un boost puede incluir un mensaje. Ese mensaje es público. {brand_name} lo envía a un servidor MetaBoost aparte. No ponga un secreto en el mensaje.

# Su conexión

Usted guarda el secreto de conexión de su monedero. Puede revocarlo en el monedero. Cerrar la sesión en {brand_name} lo quita de ese dispositivo. {brand_name} no guarda ese secreto.

# Impuestos y la ley donde vive

Usted es responsable de los impuestos y de si este regalo es legal donde vive.

# Elegibilidad

Debe cumplir la edad que exige el lugar donde vive.

# Reembolsos

{brand_name} no reembolsa un pago de Value for Value.

Preguntas sobre esta explicación: {contact_email}
```

## fr.md

```markdown
<!-- Draft pending legal review. Do not treat this text as approved. -->

Value for Value sur {brand_name} vous permet d'envoyer un cadeau aux personnes qu'une émission indique dans son flux. C'est facultatif. Vous pouvez utiliser {brand_name} sans cela.

# Qui détient l'argent

{brand_name} ne détient pas le paiement. Le paiement va de votre portefeuille aux destinataires indiqués dans le flux de l'émission. {brand_name} n'en prend aucune part.

# Ce qu'est le paiement

Le paiement est un cadeau volontaire. Vous ne pouvez pas l'annuler depuis {brand_name}. Il ne débloque pas une fonction, un abonnement, un badge, ni quoi que ce soit d'autre dans {brand_name}.

# Qui le reçoit

Le paiement entier va aux destinataires dans le flux du créateur. Le créateur choisit ces destinataires et toute répartition entre eux. {brand_name} ne les choisit pas.

# Portefeuilles et relays

Le portefeuille et tout relay qu'il utilise appartiennent à quelqu'un d'autre, pas à {brand_name}. Les conditions de votre portefeuille s'appliquent. {brand_name} n'exploite pas le portefeuille.

# Messages publics

Un boost peut inclure un message. Ce message est public. {brand_name} l'envoie à un serveur MetaBoost distinct. Ne mettez pas de secret dans le message.

# Votre connexion

Vous conservez le secret de connexion de votre portefeuille. Vous pouvez le révoquer dans le portefeuille. La déconnexion de {brand_name} le retire de cet appareil. {brand_name} ne conserve pas ce secret.

# Impôts et la loi là où vous vivez

Vous êtes responsable des impôts et de la légalité de ce cadeau là où vous vivez.

# Éligibilité

Vous devez avoir l'âge exigé là où vous vivez.

# Remboursements

{brand_name} ne rembourse pas un paiement Value for Value.

Questions sur cette explication : {contact_email}
```

## el-GR.md

```markdown
<!-- Draft pending legal review. Do not treat this text as approved. -->

Το Value for Value στο {brand_name} σας επιτρέπει να στείλετε ένα δώρο στα πρόσωπα που μια εκπομπή αναφέρει στη ροή της. Είναι προαιρετικό. Μπορείτε να χρησιμοποιείτε το {brand_name} χωρίς αυτό.

# Ποιος κρατά τα χρήματα

Το {brand_name} δεν κρατά την πληρωμή. Η πληρωμή πηγαίνει από το πορτοφόλι σας στους παραλήπτες στη ροή της εκπομπής. Το {brand_name} δεν κρατά μερίδιο.

# Τι είναι η πληρωμή

Η πληρωμή είναι ένα εθελοντικό δώρο. Δεν μπορείτε να την αναιρέσετε από το {brand_name}. Δεν ξεκλειδώνει μια λειτουργία, μια συνδρομή, ένα σήμα, ή οτιδήποτε άλλο στο {brand_name}.

# Ποιος τη λαμβάνει

Ολόκληρη η πληρωμή πηγαίνει στους παραλήπτες στη ροή του δημιουργού. Ο δημιουργός επιλέγει αυτούς τους παραλήπτες και οποιαδήποτε κατανομή μεταξύ τους. Το {brand_name} δεν τους επιλέγει.

# Πορτοφόλια και relays

Το πορτοφόλι και οποιοδήποτε relay χρησιμοποιεί ανήκουν σε κάποιον άλλον, όχι στο {brand_name}. Ισχύουν οι όροι του πορτοφολιού σας. Το {brand_name} δεν λειτουργεί το πορτοφόλι.

# Δημόσια μηνύματα

Ένα boost μπορεί να περιλαμβάνει ένα μήνυμα. Αυτό το μήνυμα είναι δημόσιο. Το {brand_name} το στέλνει σε έναν ξεχωριστό διακομιστή MetaBoost. Μην βάλετε ένα μυστικό στο μήνυμα.

# Η σύνδεσή σας

Κρατάτε το μυστικό σύνδεσης του πορτοφολιού σας. Μπορείτε να το ανακαλέσετε στο πορτοφόλι. Η αποσύνδεση από το {brand_name} το αφαιρεί από αυτή τη συσκευή. Το {brand_name} δεν αποθηκεύει αυτό το μυστικό.

# Φόροι και ο νόμος εκεί που ζείτε

Είστε υπεύθυνοι για τους φόρους και για το αν αυτό το δώρο είναι νόμιμο εκεί που ζείτε.

# Καταλληλότητα

Πρέπει να έχετε την ηλικία που απαιτεί ο τόπος όπου ζείτε.

# Επιστροφές

Το {brand_name} δεν επιστρέφει μια πληρωμή Value for Value.

Ερωτήσεις για αυτή την εξήγηση: {contact_email}
```
