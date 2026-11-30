# Rester en lien — abonnés, annonces de concert et alertes du band

Status: Implemented (2026-11-30 — migration écrite mais pas encore appliquée ; tests d'intégration à lancer avec Supabase local)

Concept de référence : `features/concept.md`, deuxième concept (décisions 9 à 17 tranchées).
Spec précédente (V1, implémentée) : `features/done/2026-11-22-v1.md`.

## User Story

En tant que spectateur qui a aimé la soirée,
je veux laisser mon courriel en proposant une tune ou depuis « Prochains concerts »,
afin d'être averti du prochain concert de JamTonic, sans créer de compte.

En tant que membre du band,
je veux annoncer un concert aux abonnés par un geste volontaire, et être averti quand une suggestion du public arrive,
afin de remplir la salle et de ne plus découvrir les suggestions en retard.

En tant que propriétaire (manager),
je veux voir et exporter la liste de nos abonnés confirmés avec leur provenance,
afin de pouvoir leur écrire plus tard (concert, sondage).

## Critères d'acceptation

### A — Abonnement du public

#### Scénario A1 — S'abonner en proposant une tune
- **Given** le formulaire « Propose une tune » (accueil ou `/s/[slug]`)
- **When** le spectateur coche « Tiens-moi au courant des prochains concerts », saisit un courriel valide et envoie
- **Then** la suggestion est enregistrée comme avant, un abonné « en attente » est créé (provenance : accueil ou la soirée), un courriel de confirmation part, et il lit le remerciement habituel suivi de « Regarde tes courriels pour confirmer ton abonnement. »

#### Scénario A2 — Case non cochée
- **Given** le même formulaire, case non cochée (état par défaut)
- **When** il envoie titre et artiste
- **Then** rien ne change par rapport à la V1 : aucun courriel demandé, aucun abonné créé

#### Scénario A3 — Courriel invalide
- **Given** la case cochée et un courriel vide ou invalide
- **When** il envoie
- **Then** message « Courriel invalide », rien n'est enregistré (ni suggestion ni abonné) et la saisie reste en place

#### Scénario A4 — S'abonner depuis « Prochains concerts »
- **Given** la section « Prochains concerts » de l'accueil (avec ou sans date annoncée)
- **When** il saisit son courriel et tape « Avertis-moi »
- **Then** abonné « en attente » (provenance : accueil), courriel de confirmation, message « Regarde tes courriels pour confirmer. »

#### Scénario A5 — Confirmation
- **Given** un courriel de confirmation reçu
- **When** il ouvre le lien puis tape « Confirmer mon abonnement »
- **Then** l'abonné passe à « confirmé » (date enregistrée) et il lit « C'est confirmé ! »
- **And** ouvrir le lien sans taper le bouton ne confirme rien (les antipourriels préchargent les liens)

#### Scénario A6 — Ne rien révéler
- **Given** un courriel déjà confirmé
- **When** quelqu'un le soumet de nouveau
- **Then** même message que pour un nouveau, aucun courriel envoyé, aucun changement d'état

#### Scénario A7 — Réinscription
- **Given** un abonné désabonné, ou encore en attente
- **When** le même courriel est soumis de nouveau
- **Then** il (re)passe « en attente » avec un nouveau consentement daté et reçoit un nouveau courriel de confirmation

#### Scénario A8 — Désabonnement
- **Given** n'importe quel courriel envoyé à un abonné
- **When** il ouvre « Me désabonner » puis tape le bouton
- **Then** il passe à « désabonné » immédiatement, sans connexion, et ne reçoit plus rien
- **And** le désabonnement en un clic des messageries (en-tête `List-Unsubscribe`) fonctionne aussi

#### Scénario A9 — Lien invalide
- **Given** un lien de confirmation ou de désabonnement falsifié, ou d'un abonné supprimé
- **When** il est ouvert
- **Then** message chaleureux « Ce lien n'est plus valide » avec retour à l'accueil, aucune erreur technique

#### Scénario A10 — Abus
- **Given** des envois répétés depuis une même adresse réseau ou vers un même courriel
- **When** la limite de fréquence est atteinte
- **Then** « Wô, pas si vite ! » et aucun courriel ne part

#### Scénario A11 — Envoi de courriels non configuré
- **Given** un environnement sans clé Resend ou sans adresse postale
- **When** le spectateur ouvre le site
- **Then** la case d'abonnement et le formulaire « Avertis-moi » ne sont pas affichés ; la suggestion fonctionne comme en V1
- **And** si l'envoi du courriel de confirmation échoue, la suggestion passe quand même et il lit que l'abonnement n'a pas passé

### B — Annonce d'un concert

#### Scénario B1 — Lieu et adresse
- **Given** le formulaire d'une session
- **When** un membre saisit le lieu (nom) et l'adresse (facultative, 200 caractères max)
- **Then** l'adresse est enregistrée ; la page publique de la soirée affiche nom et adresse complète
- **And** en résumé (« Prochains concerts », courriel) : « Nom — adresse » si l'ensemble fait 60 caractères ou moins, sinon le nom seul ; sans nom, l'adresse (tronquée à 60) sert de lieu

#### Scénario B2 — Notifier les abonnés
- **Given** une session programmée ou active, affichée sur le site, dont la date n'est pas passée, et au moins un abonné confirmé pas encore notifié
- **When** un membre tape « Notifier les abonnés », lit le nombre de destinataires et l'aperçu, puis tape « Confirmer l'envoi »
- **Then** chaque abonné confirmé reçoit un courriel : nom du concert, date, heure, lieu (règle B1), bouton vers `/s/[slug]`, lien de désabonnement
- **And** le membre lit « Annonce envoyée à N abonnés »

#### Scénario B3 — Jamais deux fois
- **Given** une annonce déjà envoyée pour ce concert
- **When** un membre relance
- **Then** seuls les abonnés confirmés depuis (ou dont l'envoi avait échoué) la reçoivent ; s'il n'y en a aucun, le bouton est désactivé avec « Tous les abonnés ont reçu l'annonce »

#### Scénario B4 — Aucun automatisme
- **Given** n'importe quelle création, modification ou changement de statut d'une session
- **When** elle est enregistrée
- **Then** aucun courriel ne part vers les abonnés

#### Scénario B5 — Conditions non remplies
- **Given** une session brouillon, terminée, non affichée sur le site, à date passée, ou aucun abonné confirmé
- **When** le membre ouvre la page de la session
- **Then** le bouton est désactivé et la raison est écrite en clair

#### Scénario B6 — Envoi partiel
- **Given** une panne du fournisseur pendant l'envoi
- **When** une partie des courriels ne part pas
- **Then** le membre lit combien sont partis et combien restent, et peut relancer pour le reste

### C — Alertes de suggestion pour le band

#### Scénario C1 — Nouvelle suggestion
- **Given** des membres actifs avec l'alerte activée (par défaut) et un vrai courriel
- **When** une suggestion nouvelle est enregistrée
- **Then** ils reçoivent « Nouvelle suggestion du public » : titre, artiste, nombre de suggestions en attente, lien vers `/espace/suggestions`

#### Scénario C2 — Regroupement
- **Given** une alerte envoyée il y a moins de 30 minutes
- **When** d'autres suggestions arrivent
- **Then** aucun courriel ne part ; la prochaine alerte, après la fenêtre, indique le total en attente

#### Scénario C3 — Doublon
- **Given** une suggestion refusée comme doublon du même participant
- **Then** aucune alerte

#### Scénario C4 — Préférence
- **Given** « Groupe › Mon profil »
- **When** un membre décoche « Recevoir un courriel quand le public propose une tune »
- **Then** il ne reçoit plus d'alerte ; les autres ne sont pas touchés

#### Scénario C5 — L'alerte ne bloque jamais
- **Given** une panne d'envoi ou une clé absente
- **When** une suggestion arrive
- **Then** elle est enregistrée et le spectateur est remercié normalement

### D — Abonnés (propriétaire)

#### Scénario D1 — Voir la liste
- **Given** le propriétaire dans « Groupe »
- **Then** il voit les totaux (confirmés, en attente, désabonnés) et la liste : courriel, état, provenance (accueil ou nom de la soirée), date

#### Scénario D2 — Exporter
- **When** il tape « Exporter (CSV) »
- **Then** il télécharge les abonnés confirmés : courriel, provenance, date de consentement, date de confirmation

#### Scénario D3 — Supprimer
- **When** il supprime un abonné (demande d'effacement)
- **Then** la ligne et son historique d'annonces disparaissent

#### Scénario D4 — Cloisonnement
- **Given** un membre non propriétaire, ou un anonyme
- **Then** aucun courriel d'abonné n'est lisible : ni page, ni export, ni requête directe ; le membre ne voit que des nombres

#### Scénario D5 — Liste vide
- **Then** « Personne n'est encore abonné. »

## Impacts UI

- `src/components/public/suggest-form.tsx` : case + champ courriel révélé + mention de consentement. `data-testid` : `subscribe-check`, `subscribe-email`, `subscribe-pending`.
- Nouveau `src/components/public/subscribe-form.tsx` (accueil, « Prochains concerts ») : `subscribe-form`, `subscribe-success`.
- Nouvelles pages `/abonnement/confirmer` et `/abonnement/desabonner` (non indexées) : `confirm-subscription`, `unsubscribe-button`.
- `src/app/page.tsx` et `src/app/s/[slug]/page.tsx` : lieu selon la règle B1.
- `src/components/espace/session-forms.tsx` : champ « Adresse » ; nouveau panneau d'annonce (`announce-panel`, `announce-button`, `announce-confirm`).
- `src/app/espace/groupe/page.tsx` : préférence d'alerte (`alert-toggle`) ; section « Abonnés » réservée au propriétaire (`subscribers-list`, `subscribers-export`).
- `src/app/confidentialite/page.tsx` : nouvelle section « Si tu t'abonnes », Resend ajouté aux fournisseurs, description corrigée.

## Impacts backend / base de données

- Migration `20261130000001_subscribers.sql` :
  - `concert_sessions.address` (texte, 200 max) ; vue `public_concerts` et fonction `public_get_session` exposent l'adresse.
  - `profiles.notify_suggestions` (booléen, vrai par défaut), modifiable par le membre lui-même.
  - Table `subscribers` (courriel unique en minuscules, état, provenance, session d'origine, texte et date du consentement, dates de confirmation et de désabonnement). RLS : lecture et suppression par `is_owner()` seulement ; rien pour `anon`.
  - Table `concert_announcements` (session, abonné, date, auteur) : `service_role` seulement.
  - Fonctions `service_role` : `subscribe_public`, `confirm_subscriber`, `unsubscribe_subscriber`, `announcement_recipients`, `suggestion_alert_recipients`.
  - Fonction membre : `announcement_summary(session)` → nombres seulement.
- `src/lib/email/` (server-only) : client Resend par `fetch` (envoi simple et par lots de 100), gabarits en fonctions pures.
- `src/lib/security/token.ts` : jeton signé d'abonné (HMAC, `JT_SECRET`), sans stockage.
- `src/lib/domain/venue.ts` : règle d'affichage du lieu. `src/lib/domain/consent.ts` : texte de consentement versionné.
- `src/lib/actions/subscriptions.ts` : abonnement, confirmation, désabonnement (public, avec `allow()`), annonce (membre), préférence d'alerte (membre), suppression d'abonné (propriétaire).
- `src/lib/actions/public.ts` : `submitSuggestion` gère l'abonnement facultatif et déclenche l'alerte du band après la réponse.
- Route `POST /api/abonnement/desabonner` (un clic des messageries) ; route `GET /espace/groupe/abonnes.csv` (propriétaire).
- Variables : `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` (facultatif), `EMAIL_POSTAL_ADDRESS` (exigée pour écrire aux abonnés).
- Types Supabase régénérés ; README (mise en place Resend, SMTP Supabase, DNS).

## Scénarios de test E2E (Playwright)

- [ ] Suggestion avec case cochée → message de confirmation en attente, abonné « en attente » en base
- [ ] Suggestion sans case → aucun abonné créé
- [ ] Confirmation par lien signé → « confirmé » en base ; lien falsifié → « Ce lien n'est plus valide »
- [ ] Désabonnement → « désabonné » en base
- [ ] Membre : « Notifier les abonnés » désactivé sur un brouillon, actif sur une session programmée affichée
- [ ] Propriétaire voit la liste ; membre non propriétaire ne la voit pas

## Hors scope

- Éditeur de campagne, sondages, statistiques d'ouverture et de clics.
- Notifications push, SMS ; rappels et annonces automatiques.
- Prénom, ville ou toute autre donnée sur l'abonné.
- Abonnement sur la page « merci » d'une soirée terminée (V2).
- Création du compte Resend, validation DNS et réglage SMTP de Supabase : étapes manuelles documentées.

## Date
2026-11-30

---
<!-- Sections ajoutées automatiquement par /spec-feature full -->

## Notes Architecture

**Verdict : 🟡 GO conditionnel.** La feature suit les patrons existants (Server Action → `allow()` → fonction SQL `service_role`, RLS par `is_member()` / `is_owner()`). Le seul élément nouveau est une dépendance externe (Resend) : elle doit rester facultative et ne jamais bloquer une écriture publique.

Risques :
- **Préchargement des liens** par les antipourriels : un GET ne doit ni confirmer ni désabonner. Page avec bouton (Server Action) ; POST séparé pour `List-Unsubscribe-Post`.
- **Énumération de courriels** : réponse identique que le courriel existe ou non ; limite par réseau et par courriel (clé = empreinte HMAC, jamais le courriel en clair dans `rate_limits`).
- **Envoi partiel** : enregistrer `concert_announcements` lot par lot, seulement après l'acceptation du lot par Resend. La relance reprend ce qui manque ; clé d'idempotence par lot.
- **Durée d'une Server Action** : lots de 100, séquentiels. Suffisant pour quelques milliers d'abonnés ; au-delà, passer à une file (hors scope).
- **Injection HTML** dans les courriels : titre, artiste, nom de session et lieu viennent d'une saisie → échappement systématique dans les gabarits.
- **Changement de signature** de `public_get_session` : `drop` puis `create`, avec `revoke`/`grant` refaits. La vue `public_concerts` gagne sa colonne en fin de liste (`create or replace`).

Points d'attention :
- Jeton d'abonné sans état : `<uuid>.<hmac("subscriber:" + uuid)>`, même secret que le participant, préfixe distinct. Jamais relié à `participant_id`.
- L'alerte du band part après la réponse (`after()` de `next/server`), dans un `try/catch` ; regroupement par `allow('alert:suggestion', 'band', 1 par 1800 s)`.
- Les courriels des membres viennent de `auth.users` : fonction `service_role` qui exclut le domaine interne des identifiants.
- `emailConfigured()` (clé + expéditeur) pour les alertes ; `subscriberEmailConfigured()` exige en plus l'adresse postale.
- Purge : les abonnés « en attente » depuis plus de 30 jours sont effacés au passage dans `subscribe_public`.
- Un fichier `'use server'` n'exporte que des fonctions asynchrones : limites et textes dans leurs propres modules.
- Après la migration : régénérer `database.types.ts`.

## Notes UX

- **Vitesse d'accès** 🟢 — l'abonnement vit là où le spectateur est déjà (suggestion, concerts) ; aucun écran de plus.
- **Clarté** 🟢 — une case, un champ, une phrase de consentement ; le bouton d'annonce dit à combien de personnes ça part.
- **Feedback** 🟡 — la confirmation se joue dans la boîte de courriels : le message doit le dire sans détour, et la page de confirmation doit conclure nettement.
- **Mobile-first** 🟢 — tout tient en une colonne ; cibles de 44 px.

Problèmes et solutions :
- 🟡 Le champ courriel ne doit apparaître qu'une fois la case cochée (sinon le formulaire paraît exiger un courriel). `type="email"`, `inputMode="email"`, `autoComplete="email"`.
- 🟡 Deux taps pour confirmer (lien puis bouton) : nécessaire contre le préchargement. Page réduite à un titre, une phrase et un seul gros bouton.
- 🟡 Envoi irréversible : confirmation en deux temps dans la page (le bouton devient « Confirmer l'envoi à N abonnés » avec « Annuler »), pas de modale.
- 🟡 Après une annonce, afficher la date du dernier envoi et le total déjà notifié, pour qu'un autre membre ne se demande pas si c'est fait.

Points forts à conserver : suggestion toujours possible sans rien donner ; message identique pour un courriel connu ou inconnu ; raisons du bouton désactivé écrites en clair.

## Gestes Mobiles

| Élément | Geste | Résultat |
|---|---|---|
| Case « Tiens-moi au courant » | Tap (ligne entière, 44 px) | Révèle ou masque le champ courriel |
| « Avertis-moi » | Tap | Envoi ; bouton en attente pendant l'appel |
| « Confirmer mon abonnement » / « Me désabonner » | Tap | Action immédiate, message de fin |
| « Notifier les abonnés » | Tap | Passe à l'étape de confirmation, sans envoyer |
| « Confirmer l'envoi » / « Annuler » | Tap | Envoie / revient à l'état initial |
| Aperçu du courriel | Tap sur l'intitulé | Déplie ou replie |
| Case d'alerte (profil) | Tap | Enregistre aussitôt |
| Supprimer un abonné | Tap puis tap de confirmation | Supprime |

Règles : aucun glissement, aucun appui long, aucune action au survol. Les actions destructives ou irréversibles (envoi, suppression) demandent un second tap, jamais une modale. Le clavier courriel s'ouvre sur le champ courriel.

États gestuels : bouton en attente (`aria-busy`, désactivé), bouton désactivé avec raison lisible, retour annoncé par `role="status"` ou `role="alert"`.

## Adaptation Tablette

- **Formulaire de suggestion** — *Contenir* : case et courriel sous la grille existante `md:grid-cols-2` ; le champ courriel prend une colonne (`md:max-w-md`).
- **« Avertis-moi » (accueil)** — *Respirer* : champ et bouton sur une ligne (`md:flex-row`).
- **Pages confirmer / désabonner** — *Contenir* : `max-w-md` centré.
- **Panneau d'annonce (session)** — *Contenir* dans la colonne existante de la page.
- **Abonnés (Groupe)** — *2 colonnes* : la liste passe en tableau (`md:table`), les totaux en ligne (`md:grid-cols-3`).

Inchangé : cibles de 44 px, gestes ci-dessus, aucun élément déplacé sur mobile. Aucun point 🔴. Contrat respecté : aucun bouton ajouté, aucune complétion d'input, aucune modale bloquante, aucun `hover:` porteur d'action.

## Adaptation Desktop

- **Suggestion / « Avertis-moi »** — *Contenir* : mêmes largeurs que la tablette, rien de plus.
- **Session** — *Paralléliser* : le panneau d'annonce suit la disposition `lg:` déjà en place sur la page, sans nouveau gabarit.
- **Abonnés** — *Contenir* : tableau en pleine largeur du contenu, export aligné à droite du titre (`lg:flex lg:justify-between`).

Shell non impacté (aucune entrée de navigation ajoutée). Aucun point 🔴. Contrat respecté : aucun bouton ajouté, aucune action réservée au survol.

## Intégration Workflow

- **Spectateur** : « Propose une tune » → coche la case → courriel → *Confirmer* → plus tard, courriel d'annonce → `/s/[slug]` → vote. Sortie : il repose son téléphone.
- **Membre** : `/espace/sessions/[id]` → statut « Programmée » → « Notifier les abonnés » → confirmation → retour à la préparation du show.
- **Membre** : courriel d'alerte → `/espace/suggestions` → créer la tune ou écarter.
- **Propriétaire** : `/espace/groupe` → Abonnés → export.

**Verdict : 🟢 Fluide.** Aucune entrée de navigation de plus ; chaque nouveauté est greffée sur un écran où l'utilisateur se trouve déjà.

Risques : un spectateur qui ne confirme jamais reste invisible (assumé, décision 12) ; l'annonce d'une session non affichée serait un cul-de-sac, d'où la condition « affichée sur le site ».

`features/workflow.md` mis à jour.

## Notes Métriques

`data/snapshot.md` n'existe pas dans ce projet et il n'y a pas de tableau `/admin` : notes établies à partir de `/espace/statistiques`.

- **Impact North Stars** : 🟡 indirect — plus de participants aux soirées grâce aux annonces.
- **Nouveaux signaux** (tous dérivables des tables, sans outil tiers) : abonnés par état et par provenance, taux de confirmation, annonces envoyées par concert, désabonnements.
- **Directives** : dater chaque transition (`consent_at`, `confirmed_at`, `unsubscribed_at`) et garder la session d'origine ; une ligne par envoi dans `concert_announcements`.
- **Affichage** : totaux dans « Groupe › Abonnés » (propriétaire). Rien d'ajouté aux statistiques dans cette itération ; pas de suivi d'ouverture ni de clics (hors scope, et plus respectueux).

## Notes Juridiques

`legal/audit.md` n'existe pas dans ce projet. Cadre applicable : Canada et Québec (LCAP pour les messages électroniques commerciaux, Loi 25 pour les renseignements personnels), pas le RGPD.

- **Domaines** : consentement, renseignements personnels, sous-traitance (Resend, hébergé hors Québec), informations légales dans les courriels.
- **Verdict : 🟡 à sécuriser avant mise en production.**

Directives obligatoires :
- **Consentement exprès** : case non cochée par défaut ; texte nommant JamTonic, la nature des messages (annonces de concerts, nouvelles, à l'occasion un sondage) et la possibilité de se désabonner. Conserver le texte exact et la date (preuve).
- **Chaque courriel aux abonnés** : identité de l'expéditeur, **adresse postale valide** et moyen de contact, lien de désabonnement fonctionnel. L'adresse postale n'est pas inventée : variable `EMAIL_POSTAL_ADDRESS`, sans laquelle aucun courriel ne part vers les abonnés.
- **Désabonnement** : effet immédiat (la loi laisse 10 jours ouvrables), sans compte, lien valide sans limite de temps.
- **Minimisation** : courriel seulement ; jamais relié à l'identifiant anonyme d'un votant.
- **Conservation** : « en attente » purgé après 30 jours ; un désabonné garde sa ligne (pour ne pas être réinscrit par erreur) jusqu'à suppression par le propriétaire ; suppression sur demande (D3), en cascade sur l'historique d'annonces.
- **Accès** : liste visible du seul propriétaire ; export réservé au propriétaire.
- **Transparence** : `/confidentialite` mise à jour (ce qui est collecté, pourquoi, Resend comme fournisseur, comment se désabonner et demander l'effacement).
- **À faire par le band, hors code** : désigner le responsable des renseignements personnels (par défaut, le propriétaire) et renseigner un courriel de contact (`NEXT_PUBLIC_CONTACT_EMAIL`). Ceci n'est pas un avis juridique.
