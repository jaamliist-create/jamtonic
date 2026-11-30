# Carte des parcours — JamTonic

Mise à jour : 2026-11-22

## Spectateur (sans compte)

```
QR code au bar ──► /s/[slug] ──► tape ses tunes ──► (propose une tune) ──► repose son téléphone
Accueil / ──► Notre répertoire ──► « Vote pour tes préférées » ──► /vote ──► /s/[slug]
Accueil / ──► « Propose une tune » ──► merci
```

États de `/s/[slug]` : programmée (ça s'en vient) · active et votes ouverts · active et votes fermés · terminée (merci) · brouillon (introuvable).

## Musicien

```
/connexion ──► /espace (tableau de bord)
   ├─► /espace/a-decouvrir ──► proposer · voter ──► « Passer à apprendre »
   ├─► /espace/a-apprendre ──► En cours ──► À réviser / Maîtrisé
   ├─► /espace/catalogue ──► fiche ──► statut · notes · genres · étiquettes
   ├─► /espace/playlists ──► playlist ──► ordonner
   ├─► /espace/sessions ──► session ──► tunes · QR ──► Active ──► classement ──► Terminée
   ├─► /espace/suggestions ──► « Créer la tune » (À découvrir) ou écarter
   ├─► /espace/statistiques
   └─► /espace/groupe ──► profil · invitations (propriétaire)
```

## Abonnés et annonces (2026-11-30)

```
« Propose une tune » ──► case « Tiens-moi au courant » ──► courriel ──► /abonnement/confirmer ──► confirmé
Accueil › Prochains concerts ──► « Avertis-moi » ──► courriel ──► /abonnement/confirmer ──► confirmé
Courriel d'annonce ──► /s/[slug] ──► vote          Tout courriel ──► /abonnement/desabonner ──► désabonné

/espace/sessions/[id] ──► « Notifier les abonnés » ──► « Confirmer l'envoi » ──► courriel aux abonnés confirmés
Suggestion du public ──► courriel d'alerte aux membres (au plus un par 30 min) ──► /espace/suggestions
/espace/groupe ──► alertes de suggestions (oui/non) · Abonnés : liste, export, suppression (propriétaire)
```

Aucun envoi au public sans le geste d'un membre. Le vote et la suggestion restent anonymes.

## Liens entre les deux mondes

- Statut « Maîtrisé » ⇒ visible dans le répertoire public et proposable en session.
- Suggestion du public ⇒ (décision d'un membre) ⇒ tune « À découvrir ».
- Votes d'une session ⇒ classement privé et statistiques.
