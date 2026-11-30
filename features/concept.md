# Concept — JamTonic, la soirée qui se construit avec le public

Date : 2026-11-22
Status: Validated (toutes les recommandations acceptées par Florian le 2026-11-22)

## Le vrai problème

> Les musiciens gèrent leur répertoire dans un Google Sheets et décident à l'oral de ce qu'ils
> apprennent. En concert, le public crie des demandes que personne n'entend. Rien ne relie
> ce que le band sait jouer, ce qu'il veut apprendre et ce que la salle a envie d'entendre.

**Qui** : deux publics. Les musiciens de JamTonic (tous égaux), et le spectateur dans un bar, téléphone dans une main, verre dans l'autre.

**Quand** :
- *Musicien* — entre deux répétitions (« on apprend quoi ? »), la veille d'un show (« on joue quoi ? »), et sur scène entre deux tunes (« ils veulent quoi ? »).
- *Spectateur* — assis au bar, il voit un QR code sur la table. Il a 20 secondes d'attention.

**Frustration** :
- Le tableur ne dit pas où en est chaque tune, ni ce que les autres ont envie de travailler.
- Les demandes du public se perdent, et le band n'a aucune mémoire de ce qui a plu d'un concert à l'autre.

## Le concept proposé

**Un seul catalogue, deux fenêtres.**

*Côté band.* Marie ouvre JamTonic sur son téléphone. Elle a entendu une tune à la radio : elle la propose dans « À découvrir » en dix secondes. Les autres passent, mettent leur vote. Jeudi, en répétition, la liste est déjà triée : on voit ce qui tente le monde. Quelqu'un tape « Passer à apprendre » — personne d'autre n'a besoin d'approuver. La tune avance ensuite à la main : en cours, à réviser, maîtrisée. Chacun garde ses notes à lui (ses accords, ses réglages) à côté des notes du groupe (la structure, la fin).

Dès qu'une tune est « Maîtrisée », elle apparaît toute seule dans le répertoire public. Dès qu'elle ne l'est plus, elle en disparaît.

*Côté public.* Au bar, Alex scanne le QR code. Pas de compte, pas d'installation : il arrive directement sur la soirée en cours, voit les tunes que le band peut jouer ce soir, tape sur celles qu'il veut entendre. Il ne voit pas les scores des autres : il vote selon son goût. Si sa tune fétiche n'y est pas, il la propose.

*Sur scène.* Entre deux morceaux, le guitariste jette un œil au classement de la soirée : ce qui monte, ce qui est demandé. Le band choisit — toujours. Le lendemain, les statistiques montrent ce qui a marché, et les suggestions du public peuvent, si le band le veut, devenir une tune « À découvrir ».

## Intégration dans le flow existant

Projet neuf : aucun flow existant. Le dépôt ne contient que le logo et le fond du hero.

**Point d'entrée public** : la page d'accueil, ou le QR code d'une session (accès direct).
**Point d'entrée privé** : `/connexion`, puis le tableau de bord.
**Sortie naturelle** : le spectateur repose son téléphone ; le musicien retourne jouer.

```
JamTonic
├── Public (sans compte)
│   ├── /                    Accueil : hero · univers · répertoire · propose · concerts
│   ├── /vote                Aiguillage vers la soirée en cours
│   └── /s/[code]            Une soirée (cible du QR code) : voter · proposer
│
├── Accès
│   ├── /connexion
│   ├── /mot-de-passe-oublie
│   └── /definir-mot-de-passe   (arrivée depuis l'invitation)
│
└── Espace du band (membres seulement)
    ├── /espace                  Tableau de bord
    ├── /espace/catalogue        Toutes les tunes · recherche · filtres · fiche
    ├── /espace/a-decouvrir      Proposer · voter · « Passer à apprendre »
    ├── /espace/a-apprendre      À apprendre · en cours
    ├── /espace/playlists        Collections libres, ordonnables
    ├── /espace/sessions         Soirées · QR code · classement en direct
    ├── /espace/suggestions      Propositions du public
    ├── /espace/statistiques
    └── /espace/groupe           Membres · invitations · mon profil
```

## Décisions métier tranchées

Toutes les recommandations ci-dessous ont été acceptées.

### Décision 1 — Le public voit-il les scores ?
**Option A** : non, chacun ne voit que ses propres votes — *Avantage : pas d'effet de meute, le band reste libre sans avoir l'air d'ignorer le « gagnant ». / Risque : moins de spectacle.*
**Option B** : classement public en direct — *Avantage : effet de jeu. / Risque : pression pour jouer le n° 1, incitation à tricher.*
**Retenu** : **A**. La promesse est « le band garde la décision finale ».

### Décision 2 — Combien de votes par spectateur ?
**Option A** : illimité (un par tune) — *simple, mais « tout cocher » ne dit rien.*
**Option B** : plafond réglable par session, 5 par défaut — *force un choix ; un réglage de plus.*
**Retenu** : **B**, plafond réglable (vide = illimité).

### Décision 3 — Identifier un spectateur sans compte
**Option A** : identifiant anonyme dans un témoin (cookie) posé par le serveur au premier vote, plus limite de fréquence par adresse réseau hachée.
**Option B** : code SMS ou courriel — *fiable, mais tue la participation au bar et collecte des données personnelles.*
**Retenu** : **A**, présenté honnêtement comme une protection raisonnable, pas une garantie.

### Décision 4 — Comment les membres entrent
**Option A** : invitation par courriel par le propriétaire technique, puis courriel + mot de passe.
**Option B** : lien magique à chaque connexion — *pénible sur scène.*
**Retenu** : **A**. Aucune inscription publique.

### Décision 5 — Une session « programmée » est-elle visible ?
**Option A** : toute session programmée ou active apparaît dans « Prochains concerts », sauf si on décoche « Afficher sur le site ».
**Option B** : rien n'est public sans action explicite.
**Retenu** : **A**, avec la case à décocher pour les événements privés. Le QR code fonctionne dans les deux cas.

### Décision 6 — Suggestions du public : avec ou sans soirée ?
**Retenu** : les deux. Le formulaire existe sur l'accueil et sur la page d'une soirée ; la suggestion garde la trace de la soirée d'où elle vient. Les suggestions identiques sont regroupées pour le band.

### Décision 7 — Tunes de la soirée : d'où viennent-elles ?
**Option A** : tout le répertoire maîtrisé, automatiquement.
**Option B** : sélection propre à la session, pré-remplie depuis une playlist ou depuis tout le maîtrisé.
**Retenu** : **B**. La sélection est une liste explicite ; une tune qui n'est plus maîtrisée cesse d'être proposée au public sans qu'on ait à la retirer.

### Décision 8 — Import du Google Sheets
**Option A** : conversion automatique catégorie → statut.
**Option B** : import en deux temps : rapport de validation, puis application avec une correspondance explicite écrite par le band.
**Retenu** : **B**. Les catégories « Rock / Pop / Franco » sont proposées comme genres ; aucun statut n'est deviné.

## États clés à concevoir

| État | Ce que l'utilisateur voit |
|------|--------------------------|
| Vide (1ère fois) | Répertoire public : « Le répertoire s'en vient ». Concerts : « Pas de date annoncée pour l'instant ». Tableau de bord : invitations à ajouter une première tune, pas de faux chiffres. |
| Nominal | Listes denses mais lisibles, statut modifiable en deux gestes, vote en un tap. |
| Limite | 200+ tunes : recherche instantanée et filtres combinables. Soirée de 60 tunes : recherche dans la page de vote. Plafond de votes atteint : message clair, on peut retirer un vote. |
| Erreur | Soirée terminée ou votes fermés : message chaleureux, pas d'erreur technique. Trop de requêtes : « Wô, pas si vite ! ». Session expirée côté membre : retour à la connexion. |

## Chemin d'évolution

- **V2** : classement en direct sans recharger (temps réel), notes personnelles partageables, marquer les tunes « jouées » pendant une soirée.
- **V3** : mode hors ligne pour la setlist sur scène, partitions et fichiers joints, export de la setlist en PDF.
- **Plus tard** : dédicaces et messages du public, pourboires, page presse et réservation.

Invariants :
- **Un seul catalogue.** Le public ne lit jamais qu'une projection filtrée du catalogue privé.
- **Le statut est toujours manuel.** Aucun vote, aucun seuil ne change un statut.
- **Les votes appartiennent à une session.** Jamais de compteur global stocké ; les cumuls sont calculés.
- **Playlists indépendantes des statuts.**
- **Une suggestion publique n'est jamais une tune** tant qu'un membre ne l'a pas décidé.

## Hors scope (pour ce concept)

- Mode hors ligne, temps réel par websocket, notifications.
- Éditeur musical (tablatures, grilles d'accords structurées), fichiers joints.
- Rôles différenciés entre musiciens (seul le propriétaire technique gère les accès).
- Biographies, photos, coordonnées et réseaux sociaux : à fournir par le band, rien n'est inventé.

---

# Concept — Rester en lien : abonnés, annonces de concert et alertes du band

Date : 2026-11-30
Status: Validated (Florian a accepté d'avance toutes les recommandations le 2026-11-30)

Ce concept s'ajoute au concept de la V1 ci-dessus. Il lève une ligne de son « Hors scope » (notifications) et nuance sa décision 3 : le vote et la suggestion restent anonymes ; le courriel n'est demandé que si le spectateur choisit de s'abonner.

## Le vrai problème

> Après la soirée, le lien avec le public se coupe : Alex a voté, proposé une tune, adoré le show,
> et il n'entendra plus jamais parler de JamTonic à moins de retomber dessus par hasard.
> De l'autre côté, une suggestion du public dort dans l'espace jusqu'à ce qu'un musicien pense à aller voir.

**Qui** : le spectateur conquis (Alex), le manager du band (Florian, propriétaire technique), et les musiciens.

**Quand** :
- *Spectateur* — au moment précis où il vient de proposer une tune : c'est là qu'il est le plus engagé.
- *Manager* — le jour où une date de concert est confirmée : « comment je le dis au monde qui nous a aimés ? ». Plus tard : « qui sont nos fans, combien, venus par quel concert ? ».
- *Musicien* — entre deux répétitions : « quelqu'un a proposé quelque chose ? ».

**Frustration** : aucun moyen de recontacter le public, aucune mémoire de qui veut des nouvelles, et des suggestions qu'on découvre en retard.

## Le concept proposé

*Côté public.* Alex vient de proposer une tune. Sous le formulaire, une case : « Tiens-moi au courant des prochains concerts ». Il la coche, un champ courriel apparaît, il l'écrit. Il reçoit un courriel « Confirme ton abonnement » : un tap, c'est fait. Il n'a pas créé de compte, et son vote reste anonyme. Le même petit formulaire existe dans « Prochains concerts » sur l'accueil — là où quelqu'un qui ne voit aucune date a justement envie d'être averti.

Trois semaines plus tard, il reçoit un courriel court : le nom du concert, la date, l'heure, le lieu, un bouton vers la page de la soirée. En bas, « Me désabonner » : un tap, sans connexion, effet immédiat.

*Côté band.* Florian crée la session du concert, la passe à « Programmée ». Sur la page de la session, un bouton : **« Notifier les abonnés »**. Il voit à combien de personnes ça partira et un aperçu du courriel, confirme, c'est envoyé. Rien ne part jamais tout seul : ni à la création, ni à l'approche de la date, ni en rappel. S'il reclique plus tard, seuls les abonnés arrivés depuis reçoivent l'annonce — personne ne la reçoit deux fois.

Dans « Groupe », Florian (propriétaire) voit ses abonnés : combien, depuis quand, venus de l'accueil ou de quelle soirée. Il peut exporter la liste pour une campagne ou un sondage à venir.

*Alertes du band.* Quand une suggestion arrive, les musiciens reçoivent un courriel : « Nouvelle suggestion du public », avec la tune et un lien vers l'espace. Un soir de concert, où les suggestions pleuvent, le band ne reçoit pas un courriel par suggestion : au plus un par demi-heure, qui dit combien attendent. Chaque musicien peut couper ces alertes dans son profil.

## Intégration dans le flow existant

**Point d'entrée public** : le formulaire « Propose une tune » (accueil et page d'une soirée) ; la section « Prochains concerts » de l'accueil.
**Point d'entrée privé** : la page d'une session (annonce), « Groupe » (abonnés, préférence d'alerte).
**Sortie naturelle** : le spectateur ferme son courriel ; le manager retourne préparer le show.
**Impact sur l'existant** : la session gagne une adresse (facultative) ; la page Confidentialité n'affirme plus « aucun courriel » ; le formulaire de suggestion reste utilisable sans rien donner.

```
JamTonic
├── Public (sans compte)
│   ├── /                        Propose une tune  + case « Tiens-moi au courant »   ← nouveau
│   │                            Prochains concerts + « Sois averti du prochain »    ← nouveau
│   ├── /s/[code]                Propose une tune  + case « Tiens-moi au courant »   ← nouveau
│   ├── /abonnement/confirmer    Arrivée depuis le courriel de confirmation          ← nouveau
│   └── /abonnement/desabonner   Arrivée depuis « Me désabonner »                    ← nouveau
│
└── Espace du band
    ├── /espace/sessions/[id]    Lieu + adresse · « Notifier les abonnés »           ← nouveau
    └── /espace/groupe           Mon profil : alertes de suggestions (oui/non)       ← nouveau
                                 Abonnés (propriétaire) : total, liste, export       ← nouveau
```

## Décisions métier tranchées

Toutes les recommandations sont retenues (accord donné d'avance).

### Décision 9 — Par quel canal notifier le public ?
**Option A** : courriel seulement — *Avantage : marche sur tous les téléphones sans rien installer, se lit trois semaines plus tard, un seul fournisseur (Resend). / Risque : peut finir dans les pourriels.*
**Option B** : notifications du navigateur (push) — *Avantage : instantané. / Risque : sur iPhone, exige d'installer le site sur l'écran d'accueil ; personne ne fait ça au bar. Permission souvent refusée par réflexe.*
**Retenu** : **A**. « Autoriser les notifications » veut dire donner son courriel et confirmer. Le push reste possible plus tard sans rien défaire.

### Décision 10 — Où vivent les abonnés ?
**Option A** : chez le fournisseur d'envoi seulement — *Avantage : rien à stocker. / Risque : le band ne possède pas sa liste, pas de trace de provenance, changement de fournisseur pénible.*
**Option B** : dans les données du band, le fournisseur ne fait qu'acheminer — *Avantage : le manager garde sa liste, la preuve du consentement et la provenance ; export libre. / Risque : le band devient gardien de données personnelles (Loi 25).*
**Retenu** : **B**. C'est exactement le besoin exprimé (« garder des infos pour plus tard »). On remplace ici la piste évoquée plus tôt (contacts chez Resend).

### Décision 11 — Que garde-t-on sur un abonné ?
**Option A** : le courriel, la date et le texte du consentement, la provenance (accueil ou soirée), l'état (en attente, confirmé, désabonné).
**Option B** : en plus, prénom, ville, goûts — *Avantage : campagnes plus fines. / Risque : formulaire plus long au bar, plus de données à protéger, rien n'en a besoin aujourd'hui.*
**Retenu** : **A**. Le strict nécessaire ; on enrichira si une campagne le justifie, avec un nouveau consentement.

### Décision 12 — Confirmation par courriel ?
**Option A** : abonnement immédiat — *Avantage : zéro friction. / Risque : n'importe qui peut inscrire le courriel d'un autre ; le band enverrait du pourriel sans le savoir, et sans preuve de consentement.*
**Option B** : confirmation en un tap dans un premier courriel — *Avantage : preuve solide (LCAP), liste propre, bonne réputation d'envoi. / Risque : certains ne confirmeront pas.*
**Retenu** : **B**. Seuls les abonnés confirmés reçoivent des annonces. La confirmation peut se faire le lendemain.

### Décision 13 — Qui peut annoncer un concert, qui voit les abonnés ?
**Option A** : tout réservé au propriétaire — *Avantage : contrôle. / Risque : le band dépend d'une seule personne pour annoncer un show.*
**Option B** : tout membre peut annoncer un concert (il ne voit que le nombre de destinataires) ; seul le propriétaire voit et exporte la liste des courriels.
**Retenu** : **B**. Fidèle à « membres égaux », et les données personnelles restent chez une seule personne.

### Décision 14 — Quand part une annonce ?
**Option A** : automatiquement à la programmation d'une session.
**Option B** : seulement par le bouton « Notifier les abonnés », avec aperçu et confirmation.
**Retenu** : **B**, sans exception. Aucun envoi automatique, aucun rappel, aucune récurrence. Conditions : session programmée ou active, affichée sur le site, avec une date. Une personne ne reçoit jamais deux fois l'annonce d'un même concert ; recliquer n'atteint que les nouveaux abonnés.

### Décision 15 — Le lieu : nom et adresse
**Question** : quoi afficher quand le lieu est long ?
**Option A** : toujours nom + adresse complète — *risque : illisible sur mobile et dans le courriel.*
**Option B** : le nom du lieu d'abord ; l'adresse s'ajoute seulement si l'ensemble reste court (une ligne de téléphone, environ 60 caractères). Sinon le nom seul. Sans nom, l'adresse sert de lieu.
**Retenu** : **B**, partout où le lieu est affiché en résumé (courriel, « Prochains concerts »). L'adresse complète reste visible sur la page de la soirée.

### Décision 16 — Alertes de suggestion pour le band
**Option A** : un courriel par suggestion — *risque : quarante courriels un soir de concert, tout le monde coupe.*
**Option B** : courriel à la première suggestion, puis au plus un par demi-heure indiquant combien attendent ; préférence par membre, activée par défaut. Les doublons d'une suggestion déjà reçue ne déclenchent rien.
**Retenu** : **B**. Ce n'est pas une notification récurrente : rien ne part s'il n'arrive rien.

### Décision 17 — Campagnes libres (sondage, nouvelles)
**Option A** : éditeur de campagne dans l'espace dès maintenant — *gros morceau, peu utilisé.*
**Option B** : pour l'instant, export de la liste confirmée par le propriétaire ; l'envoi libre viendra en V2.
**Retenu** : **B**. Le consentement recueilli couvre déjà « annonces de concerts et nouvelles du band, à l'occasion un sondage », pour ne pas avoir à le redemander.

## États clés à concevoir

| État | Ce que l'utilisateur voit |
|------|--------------------------|
| Vide (1ère fois) | Groupe : « Personne n'est encore abonné. » Session : bouton d'annonce désactivé avec la raison (« Aucun abonné confirmé », « Ajoute une date », « Session non affichée sur le site »). |
| Nominal | Spectateur : « Regarde tes courriels pour confirmer. » puis « C'est confirmé ! ». Membre : « Annonce envoyée à 42 abonnés », avec la date du dernier envoi. |
| Limite | Courriel déjà abonné : même message que pour un nouveau (on ne révèle rien). Désabonné qui se réinscrit : nouvelle confirmation. Annonce relancée : « 3 nouveaux abonnés depuis le dernier envoi ». Soir de concert : alertes du band regroupées. |
| Erreur | Envoi de courriels non configuré : l'abonnement et l'annonce disent clairement que c'est indisponible, la suggestion passe quand même. Lien de confirmation invalide : message chaleureux et invitation à se réinscrire. Envoi partiel : le membre voit combien sont partis et peut relancer pour le reste. |

## Chemin d'évolution

- **V2** : campagnes libres depuis l'espace (nouvelles, sondage), abonnement proposé sur la page « merci » d'une soirée terminée.
- **V3** : préférences de l'abonné (concerts seulement, région), notifications push pour ceux qui installent le site.
- **Plus tard** : segments (« ceux venus à tel concert »), dédicaces, pourboires.

Invariants :
- **Le vote et la suggestion restent anonymes.** L'abonnement n'est jamais relié à l'identifiant anonyme d'un votant.
- **Aucun envoi au public sans geste d'un membre.** Jamais d'automatisme, jamais de récurrence.
- **Pas d'envoi sans consentement confirmé**, et le désabonnement fonctionne toujours en un tap, sans compte.
- **La liste appartient au band** ; le fournisseur d'envoi est remplaçable.
- **Une suggestion publique n'est jamais une tune** : l'alerte informe, elle ne décide de rien.

## Hors scope (pour ce concept)

- Éditeur de campagne, sondages, statistiques d'ouverture et de clics.
- Notifications push, SMS.
- Prénom, ville ou toute autre donnée sur l'abonné.
- Rappels avant un concert, annonces automatiques.
- Configuration du compte Resend et du DNS (étapes manuelles, documentées dans le README).
