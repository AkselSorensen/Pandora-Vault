# Pandora Shield — reprise par Claude

Projet Windows dans C:\Users\azrae\Desktop\Pandora-Shield. Langue de travail française. L’interface Nuxt 4 et les API Nitro tournent sous Node 24, PostgreSQL 17 sous Docker. Lire README.md, server/api/[action].ts, server/security.ts, prisma/schema.prisma, client.mjs, shield/ et tests/ avant toute modification. Ne jamais copier les secrets du .env dans une conversation, un dépôt, un addon ou une archive.

## Priorité du 16 décembre 2026 — paiement et certificat de protection

À développer. Stripe et les attestations décrites ici ne sont pas encore implémentés. Le reste du guide décrit le fonctionnement actuel. Objectif pour chaque protection payante, permettre au client de vérifier quel fichier a été livré, quelles protections sont présentes et quels essais ont réellement réussi.

### 1. Facturer chaque protection avec Stripe

- Conserver la popup de dépôt. L’admin examine la demande, fixe le devis, la devise et le périmètre. Afficher le prix total et les prestations avant acceptation. Aucun barème validé à ce jour. Ne pas facturer automatiquement les demandes IP ou les activations.
- Créer une session Stripe Checkout à paiement unique côté serveur pour la révision du devis acceptée, avec montant en unité monétaire minimale lu en base. Vérifier le propriétaire et empêcher les doublons. N’envoyer à Stripe ni code, ni clé DRM, ni IP de jeu. Développer en mode test.
- Vérifier la signature du webhook sur le corps brut. Contrôler le compte, le mode, la session, la commande, la révision, le montant, la devise et le statut payé. Gérer les paiements différés, échecs, expirations, doublons et événements désordonnés. Traiter chaque événement de manière idempotente en transaction. Le retour navigateur ne prouve aucun paiement.
- États séparés pour devis, paiement, traitement, licence et certificat. Bloquer côté API le lancement de la protection payante et sa livraison avant confirmation du paiement. Préserver les anciennes commandes. Informer le client et afficher le reçu dans son historique. Un remboursement ou litige déclenche une revue administrative sans effacer les preuves techniques.
- Références officielles [Checkout](https://docs.stripe.com/checkout/fulfillment) et [webhooks](https://docs.stripe.com/webhooks/signature). Conserver les secrets uniquement côté serveur.

### 2. Émettre une attestation Pandora Shield par version livrée

- Réserver l’identifiant du script en brouillon avant la compilation. Remplacer le contournement de première livraison décrit plus bas. Ne jamais livrer une notice seule comme protection terminée.
- Dans l’atelier admin, ajouter une fiche de contrôle par version et moteur. Vérifier le manifeste signé, les empreintes des fichiers, l’absence de secrets dans le ZIP, le démarrage autorisé et le refus avec IP non autorisée, licence révoquée, version incorrecte, fichier altéré ou ticket expiré. Contrôler aussi l’arrêt des fonctions protégées et l’écran Pandora Kimetsu. Tester le livrable réel dans un environnement isolé.
- Enregistrer pour chaque contrôle le résultat, la date UTC, l’environnement, la version du moteur, le vérificateur et une référence de preuve privée. Distinguer « Réussi », « Échoué » et « Non testé ». Les simulations Lua et captures Chrome ne constituent pas une validation dans un jeu. Aucun badge de validation en jeu sans essai réel du paquet concerné.
- Calculer le SHA-256 du ZIP final après emballage. Conserver le certificat séparément pour éviter de modifier cette empreinte. Associer la commande, le script, sa version, le moteur, le manifeste, les contrôles et la livraison à un identifiant public aléatoire non séquentiel. Empêcher l’émission si un contrôle obligatoire manque, échoue ou porte sur un autre fichier. Une modification du ZIP impose de nouveaux contrôles et une nouvelle attestation.
- Signer les données canoniques de l’attestation avec une clé Ed25519 dédiée, distincte du DRM. Prévoir un identifiant de clé et la conservation des anciennes clés publiques. Conserver les données signées immuables et journaliser séparément toute révocation ou tout remplacement avec motif et date. Vérifier la signature avant d’afficher un statut valide.
- Dans Mes scripts et le suivi de commande, proposer « Télécharger le certificat » en PDF et JSON signé, avec un QR code vers /verifier/{id}. Présentation noire et rouge, marque Pandora Shield, date, version, empreinte et résultats explicites. Séparer le badge de protection du statut actuel de la licence.
- Sur la page de vérification, comparer localement l’empreinte du ZIP sélectionné, sans téléverser le code. Distinguer document valide, remplacé, révoqué, inconnu, signature invalide, fichier différent et vérification indisponible. Aucun résultat positif par défaut. Ne pas exposer l’identité du client, le nom confidentiel du projet, les sources, les adresses IP, les clés ou les preuves internes. Restreindre les téléchargements privés au propriétaire et aux admins autorisés.
- Décrire aussi la protection des sources déposées, les accès administrateurs, les durées de conservation et les suppressions, uniquement selon les mesures effectivement vérifiées. Ne pas annoncer de chiffrement de bout en bout si l’équipe peut lire les sources.

**Texte client proposé**

> Pandora Shield atteste que le fichier identifié par cette empreinte SHA-256 a passé les contrôles indiqués à la date d’émission. Cette attestation couvre uniquement la version et les environnements mentionnés. Elle ne garantit ni l’absence de vulnérabilités ni l’impossibilité de contourner la protection.

Présenter ce document comme une attestation interne de protection et d’intégrité. Ne pas prétendre à une certification indépendante ou à un audit complet du code.

### 3. Critères de recette avant ouverture aux clients

- En environnement de test, rejouer un webhook valide puis falsifié, simuler un mauvais montant et un paiement différé. Attendre une seule livraison et une seule attestation pour la bonne version payée.
- Vérifier qu’un autre client ne peut télécharger ni le fichier ni le certificat privé. Tester le QR code, la signature falsifiée, le ZIP modifié d’un octet, la révocation, le remplacement et une panne du service de vérification.
- Vérifier la persistance après redémarrage et les deux parcours réels Garry’s Mod et nanos world. Consigner ce qui reste non testé dans le compte rendu de reprise.

## Démarrage et séparation des environnements

- start.bat démarre la base, applique les migrations et ouvre http://localhost:3000. stop.bat arrête le service et la base. Pour recompiler sous Windows, fermer le service avant setup.bat build, car Prisma verrouille sa DLL.
- Utiliser PowerShell depuis la racine avec la version locale de Node. Le PATH système contient aussi une version plus ancienne.
- PostgreSQL écoute sur 127.0.0.1:55439. Le schéma public contient les vraies données. Les tests écrivent uniquement dans qa. Conserver le volume Docker et sauvegarder le .env séparément. MASTER_KEY protège les fichiers et les licences et sert à dériver la clé de signature. Sa perte est critique.
- L’admin utilise ADMIN_EMAIL, ADMIN_PASSWORD et le TOTP associé à ENROLL_BASE32. Ne pas partager le .env avec les clients. Aucune clé privée dans le navigateur ou dans le Lua.

## Circuit utilisateur et liste blanche

1. Un client dépose une demande de protection ou d’activation. Les fichiers restent chiffrés en base. Ne jamais exécuter des sources remises par un client sur le serveur Pandora.
2. L’admin prépare et vérifie le livrable hors ligne, le dépose, renseigne la version et la limite de serveurs, puis clôture la demande. La licence créée n’autorise aucune IP. Le bouton de clôture ne transforme pas automatiquement un dépôt en addon protégé.
3. Dans Mes serveurs, le client sélectionne le script et la licence, saisit une IPv4 ou IPv6 et explique la demande. Seul l’admin ajoute une entrée directement ou accepte une demande. Refuser laisse les autorisations intactes. L’acceptation et la clôture s’effectuent dans une transaction sérialisable. Une nouvelle licence de même script a sa propre liste.
4. L’adresse de référence est l’IP source de la connexion TCP reçue par Pandora. Utiliser l’IP publique de sortie du serveur de jeu, qui peut différer de l’adresse de connexion des joueurs. Le port du jeu ne fait pas partie de l’IP. Les en-têtes X-Forwarded-For et les IP dans le corps ne font pas autorité. Les journaux admin indiquent les adresses observées. En local utiliser 127.0.0.1. Ne jamais autoriser globalement une passerelle mutualisée.
5. Le client obtient la clé depuis Mes licences. Le relais utilise l’identifiant numérique du script visible sur sa fiche, distinct de l’identifiant de licence, et la version exacte, sans ajouter de préfixe v. Une rotation invalide la clé précédente.

## Fabriquer une distribution signée

Exécuter uniquement sur le poste de confiance qui détient le .env Pandora. Remplacer 42 et 1.0.0 par les valeurs réelles. Chaque commande crée un nouveau dossier releases et affiche son chemin. Les exemples utilisent le serveur local.

```powershell
$env:PATH="$PWD\.runtime\node_modules\node-win-x64\bin;$env:PATH"
node --env-file=.env shield/pack.mjs nanos 42 1.0.0 shield/example.lua 18473 http://localhost:3000
node --env-file=.env shield/pack.mjs gmod 42 1.0.0 shield/example.lua 18474 http://localhost:3000
```

Le dernier argument est l’origine, sans slash final. Pour un serveur distant configurer une véritable origine HTTPS avant de signer. Le SaaS actuel écoute sur la boucle locale. Il n’est pas publié sur Internet. Prévoir TLS avec conservation et validation de l’IP source avant un déploiement distant. Ne pas simplement faire confiance aux en-têtes envoyés par le client.

Le fichier source est un fragment Lua serveur compatible avec le parseur luamin. Il est inséré dans initialize du fichier shield/guard.lua. Il doit retourner une fonction de nettoyage. Les appels métier doivent revérifier allowed() avant chaque action importante, y compris les événements, timers et réponses différées. Retirer les hooks et timers lors de la désactivation. Ne jamais laisser une copie autonome du code métier dans autorun. Le fichier shield/example.lua illustre le contrat. Les extensions GLua et les projets multifichiers nécessitent une adaptation manuelle. Le packager ne lance pas le code client.

La distribution contient le dossier de jeu pandora-42, le manifeste signé pandora.json, le relais Node, shield.json et un exemple de configuration de licence. Le manifeste couvre le Lua compacté et le Package.toml éventuel. Le nom des variables locales est raccourci et les commentaires sont retirés. Conserver la source lisible à part. La minification ne chiffre pas le Lua.

## Installer sur le serveur de jeu

1. Garder la distribution hors accès public. Installer Node 24. Copier license.env.example en license.env et renseigner PANDORA_LICENSE avec la clé complète. Protéger ce fichier par les permissions du système. Ne jamais mettre cette clé dans un fichier partagé avec les joueurs.
2. Déplacer le sous-dossier pandora-42 dans le dossier du jeu et modifier root dans shield.json pour pointer vers ce dossier réel, de préférence avec un chemin absolu utilisant des slashs. Le relais doit lire les mêmes fichiers que le jeu. Ne pas distribuer les sources originales. Vérifier la clé publique du fichier shield.json via un canal sûr lors de l’installation. Une instance et un port local distincts par addon.
3. Lancer start-bridge.bat ou la commande ci-dessous depuis le dossier de distribution. Laisser le relais fonctionner sous un compte dédié sans droits d’administration et le démarrer avant le jeu.

```powershell
node --env-file=license.env shield/bridge.mjs shield.json
```

- nanos world — placer le dossier dans Packages, déclarer son nom dans les packages de la section game de Config.toml et vérifier Server/Index.lua. L’adaptateur utilise HTTP.RequestAsync, Timer.SetInterval et os.time. Vérifier la disponibilité de ces fonctions dans la version du serveur.
- Garry’s Mod — placer le dossier dans garrysmod/addons. Le point d’entrée est lua/autorun/server. Sur serveur dédié, le relais local nécessite -allowlocalhttp. Ce paramètre élargit l’accès HTTP local de tous les addons du serveur. Isoler la machine et ne charger que des addons de confiance. Ne pas exposer le port du relais sur Internet.
- Les deux adaptateurs affichent « Sécurisé par Pandora Shield » dans la console serveur. L’absence de clé, de relais, d’autorisation ou de réponse valide empêche le démarrage du fragment. L’arrêt concerne l’addon, jamais le serveur de jeu entier.

## Contrat DRM v2

POST /api/validate reçoit digest (SHA-256 de la clé aléatoire), script, version, nonce de 24 octets en hexadécimal, timestamp en millisecondes et proof. Utiliser challenge() dans client.mjs pour reproduire exactement la sérialisation HMAC-SHA256. Le secret brut ne circule pas sur cette route. Les anciens clients qui envoyaient key doivent être mis à jour avec le serveur.

Le backend retrouve et déchiffre la clé, compare la preuve en temps constant, contrôle la fraîcheur, le nonce unique, le script, la version, l’état, l’expiration et l’IP autorisée. Il journalise la décision. Le ticket Ed25519 lie le nonce, la licence, le script, la version et l’IP. Sa durée maximale est 60 secondes. Le client valide la signature avec la clé publique épinglée. GET /api/public-key sert au provisionnement initial. Ne pas télécharger une nouvelle clé à chaque validation.

Le relais vérifie le manifeste et renouvelle son ticket toutes les 20 secondes. Le Lua interroge POST /lease sur 127.0.0.1 toutes les 5 secondes avec le jeton local de la distribution. Ce jeton n’est pas une clé de licence. Une réponse valide fournit l’expiration en secondes Unix. L’expiration est surveillée chaque seconde. Synchroniser les horloges. Une révocation est constatée au renouvellement suivant, avec la latence réseau et le délai de sondage. En cas d’absence de réponse, le dernier ticket ne peut pas prolonger sa propre validité.

## Limites et prochaine intervention

Le propriétaire de la machine peut modifier le Lua, le relais, la clé publique ou l’horloge. Une signature vérifie une distribution intacte tant que son vérificateur reste fiable. Pour une opération métier réellement irremplaçable, conserver sa logique ou ses données sur un service Pandora qui contrôle lui-même l’autorisation. Le service fournit déjà des tickets signés, mais aucune logique métier spécifique à un addon client n’a été fournie. Ne jamais télécharger de Lua à exécuter, ni ajouter de suppression de données ou de sanction automatique.

La prochaine étape est un essai sur les deux serveurs dédiés réels avec un addon représentatif. Vérifier son démarrage, ses hooks, le rechargement du package, la panne HTTP, l’expiration et le nettoyage. Les simulations Lua ne prouvent pas la compatibilité des moteurs. Pour une mise en ligne, prévoir aussi la gestion des sauvegardes, la limitation de débit partagée et la rotation des clés avec migration.

## Références des moteurs

- https://docs.nanos-world.com/docs/scripting-reference/static-classes/http
- https://docs.nanos-world.com/docs/scripting-reference/static-classes/timer
- https://docs.nanos-world.com/docs/getting-started/essential-concepts
- https://wiki.facepunch.com/gmod/Global.HTTP

## Tests reproductibles

Depuis la racine, après compilation, avec PostgreSQL actif et le PATH Node 24 ci-dessus. Ne jamais lancer workflow.mjs sur l’instance principale. Le test crée des comptes et des fichiers. Les ports 3101 et 19487 doivent être libres.

```powershell
$env:DATABASE_URL=((Get-Content .env | Where-Object {$_ -like 'DATABASE_URL=*'}) -replace '^DATABASE_URL=','')+'?schema=qa'
$env:APP_ORIGIN='http://localhost:3101'
$env:HOST='127.0.0.1'
$env:PORT='3101'
node node_modules/prisma/build/index.js migrate deploy
$server=Start-Process -WindowStyle Hidden -FilePath (Get-Command node.exe).Source -ArgumentList '--env-file=.env','.output/server/index.mjs' -PassThru
try {
 Start-Sleep 8
 node --env-file=.env tests/workflow.mjs
 node --env-file=.env node_modules/@playwright/test/cli.js test ip.spec.ts --workers=1
} finally { Stop-Process -Id $server.Id }
```

Pour tester les fichiers Lua générés, installer fengari-node-cli dans .runtime si nécessaire puis remplacer les chemins suivants par les fichiers générés. Les tests simulent les API des moteurs.

```powershell
.runtime\node_modules\.bin\fengari.cmd tests/guard.lua gmod CHEMIN_SERVEUR_GMOD.lua CHEMIN_CLIENT_GMOD.lua
.runtime\node_modules\.bin\fengari.cmd tests/guard.lua nanos CHEMIN_SERVEUR_NANOS.lua CHEMIN_CLIENT_NANOS.lua
```
 
## État vérifié le 15 décembre 2026

Compilation Nuxt réussie, HTTP 200 sur localhost:3000. Sur PostgreSQL isolé, tests positifs pour les comptes, les rôles, le dépôt, les versions, les changements IP, le refus hors liste, la rotation de clé, la signature et le rejet du rejeu. Le relais testé sur le port 19487 a refusé un fichier modifié, autorisé le paquet restauré et coupé après révocation. Les deux exemples compactés ont passé le banc Lua simulé avec refus initial, autorisation, arrêt puis expiration. Aucun serveur dédié réel testé. Les dossiers de démonstration dans releases ne sont pas des licences utilisables.

## Point important pour la première livraison

La création du numéro de script intervient à la clôture du premier dossier. Ne jamais deviner le prochain ID ni fournir le code sans protection. Pour un nouveau script, préparer le fragment localement, publier une notice de provisionnement explicite comme premier livrable, puis utiliser le vrai numéro attribué pour fabriquer une distribution via une demande de mise à jour et une nouvelle version. Déposer le paquet signé de cette version avant de clôturer la mise à jour. Pour éviter cette double opération, une prochaine évolution pourra réserver l’identifiant en amont et distinguer un brouillon d’une version publiée. Les secrets ne doivent jamais être inclus dans le ZIP.

## Écran plein écran Pandora Kimetsu

Le générateur intègre shield/denied.html et la montagne aux deux paquets signés. Régénérer les anciens paquets puis remplacer les dossiers complets. L’écran est côté joueur, la décision reste côté serveur. Les notifications console sont conservées pour le diagnostic. Le visuel disparaît automatiquement après autorisation.

- Garry’s Mod utilise un panneau DHTML, un booléen global par script et un fichier materials/pandora_shield/mountain.png. Vérifier la distribution des ressources aux joueurs et FastDL si présent.
- nanos world utilise Client/Index.lua et Client/UI/denied.html. Le serveur diffuse le statut toutes les deux secondes et lors du renouvellement pour les nouveaux arrivants.
- Le test tests/guard.lua prend désormais trois arguments, moteur, chemin Lua serveur et chemin Lua client. Affichage, masquage et expiration testés sous Fengari. Aperçu Chromium dans test-results/kimetsu.png. Confirmer le rendu sur les deux jeux, notamment lors de la reconnexion.
