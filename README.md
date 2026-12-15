# Pandora Shield

Double-cliquer sur start.bat sous Windows avec Docker Desktop et npm. L'application écoute sur http://localhost:3000. Utiliser stop.bat pour arrêter le serveur et PostgreSQL. Après modification des sources, lancer stop.bat puis setup.bat build puis start.bat.

## Connexion

Créer un compte client depuis l'écran de connexion. Pour l'administration, ouvrir le fichier .env local et utiliser ADMIN_EMAIL et ADMIN_PASSWORD. Ajouter ENROLL_BASE32 comme clé manuelle dans une application TOTP (SHA-1, 6 chiffres, 30 secondes). Le compte administrateur apparaît à sa première connexion. Garder .env privé et conserver une copie chiffrée hors du PC. MASTER_KEY est indispensable pour déchiffrer les fichiers et licences.

## Demandes

Le client envoie une demande depuis la fenêtre Protection ou Activation. Les fichiers (20 maximum, 10 Mio au total) et la référence d’achat sont facultatifs. L’administrateur contrôle la commande et intègre le contrôle de licence dans le code en environnement isolé. Ne jamais exécuter des sources non fiables sur le poste. Déposer la version protégée, vérifier les empreintes puis choisir « Terminée » pour publier, générer la licence puis ajouter explicitement une IP depuis l’administration. « Approuvée » est une étape intermédiaire. Les changements IP sont également appliqués à la clôture. Les notes internes restent réservées à l’administration.

## DRM

client.mjs fournit validate(origin, key, script, version, pinnedPublicKey). Passer l'identifiant numérique du script et la chaîne de version exacte. Récupérer publicKey de GET /api/public-key sur une connexion fiable lors du provisionnement. Conserver cette clé publique épinglée. Refuser de démarrer le script en cas d'erreur ou de résultat faux. La signature de fichier porte sur le SHA-256 hexadécimal en UTF-8. Les sources ne sont ni exécutées ni automatiquement obfusquées. Le contrôle doit être intégré au logiciel distribué. Les connecteurs Lua et le contrôle de paiement ne sont pas inclus.

## Exploitation locale

Nuxt est exécuté sous Node 24 local. PostgreSQL 17 sous Docker stocke les comptes, historiques et fichiers chiffrés dans le volume pandora-shield_database. Sauvegarder la base via pg_dump et conserver les secrets séparément. Éviter docker compose down -v qui détruirait le volume. Ne pas exposer ce serveur directement sur Internet. Prévoir TLS, filtrage réseau, sauvegardes testées et analyse antivirus avant déploiement. L'IP vient de la connexion TCP, sans interpréter les en-têtes proxy. Pour un essai sur ce PC utiliser 127.0.0.1.

## Tests

npm test lance les tests unitaires. Sur une instance de test isolée, npm run e2e utilise Chrome et node --env-file=.env tests/workflow.mjs teste les API. Ces deux commandes créent des données.

## Intégration DRM v2
Consulter [CLAUDE.md](CLAUDE.md) pour le protocole actuel, les exemples Lua nanos world et Garry’s Mod, la génération signée et les essais de révocation.
