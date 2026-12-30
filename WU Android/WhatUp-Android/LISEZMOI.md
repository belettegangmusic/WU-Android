# WhatUp! pour Android

Même base Supabase que la version iPhone : mêmes comptes, mêmes discussions.
Rien à changer dans Supabase.

## Obtenir l'APK
1. Sur GitHub, crée un nouveau dépôt **privé** (par ex. `WhatUp-Android`).
2. Mets-y **tout le contenu** de ce dossier, à la racine.
   Le dossier caché `.github` est parfois oublié à l'envoi : s'il manque, fais
   *Add file > Create new file*, nomme-le `.github/workflows/build.yml` et colle son contenu.
3. Onglet **Actions** > *Build WhatUp Android* > **Run workflow** (ou attends le lancement automatique).
4. Quand c'est vert, ouvre l'exécution et télécharge **WhatUp-APK** (un zip contenant `app-release.apk`).

## Installer
Ouvre l'APK sur le téléphone, accepte « Installer des applis inconnues », puis installe.
Android 8 ou plus récent. Garde *Android System WebView* à jour.

## Limites
- Notifications : seulement tant que l'app est ouverte ou récemment en arrière-plan.
  App fermée, il faudrait ajouter Firebase Cloud Messaging et un envoi côté serveur.
- Appels : pas disponibles (comme sur iPhone).
- `app/whatup.keystore` signe l'APK. Garde-le : sans lui, une mise à jour
  oblige à désinstaller l'app. Ne le publie pas dans un dépôt public.
