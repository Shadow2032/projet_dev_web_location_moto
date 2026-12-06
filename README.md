# MotoLuxe

Application web de **location de motos de luxe** (thème 3 : location de matériel).
Les clients parcourent le catalogue et réservent une moto. Les administrateurs gèrent le catalogue, valident les réservations et suivent l'usage des motos (états des lieux, entretiens, statistiques).

- **Équipe** : Alexandre MISSUD(`Shadow2032`), Nathan LEFEBVRE(`nlefebvrefr-web`), Ethan SAMUEL(`EthanESILV`)
- **Vidéo de démonstration** : https://youtu.be/nbBndtp2ZBU

---

## Sommaire

1. [Lancer le projet](#1-lancer-le-projet)
2. [Comptes de test](#2-comptes-de-test)
3. [Fonctionnalités](#3-fonctionnalités)
4. [Composants génériques](#4-composants-génériques)
5. [Sécurité](#5-sécurité)
6. [Routes de l'API](#6-routes-de-lapi)


---

## 1. Lancer le projet

### Prérequis

- [Docker Desktop](https://www.docker.com/products/docker-desktop/), **lancé**. Docker fournit Node.js et PostgreSQL : il n'y a rien d'autre à installer.
- Git.
- Les ports **3000** (API), **5173** (site) et **5432** (base de données) doivent être libres.

### Installation (la première fois)

```bash
# 1. Récupérer le projet
git clone https://github.com/Shadow2032/projet_dev_web_location_moto.git
cd projet_dev_web_location_moto

# 2. Créer le fichier de configuration à partir du modèle
cp .env.example .env              # Windows PowerShell : Copy-Item .env.example .env

# 3. Lancer les trois services : API, site et base de données
docker compose up -d

# 4. Créer les tables
docker compose exec backend npm run migrate

# 5. Remplir la base avec les données de démonstration
docker compose exec backend npm run seed
```

Au premier lancement, chaque conteneur installe ses dépendances (`npm install`). Il faut compter une à deux minutes avant que le site réponde.

Le fichier `.env` contient le mot de passe de la base et le secret de signature des tokens (`JWT_SECRET`). Les valeurs du modèle suffisent pour tester en local. Pour un vrai déploiement, il faudrait les remplacer par de longues chaînes aléatoires.

### Ouvrir l'application

| Quoi | Adresse |
|---|---|
| Site | http://localhost:5173 |
| API | http://localhost:3000/api |
| Vérifier que l'API répond | http://localhost:3000/api/health → `{"status":"ok"}` |

### Commandes utiles

| Besoin | Commande |
|---|---|
| Arrêter le projet | `docker compose stop` |
| Le relancer | `docker compose start` |
| Remettre les données de démonstration à zéro | `docker compose exec backend npm run seed` |
| Voir les logs de l'API | `docker compose logs backend --tail 50` |
| Recharger l'API automatiquement à chaque modification du code (pratique sous Windows) | `docker compose watch` |
| Tout supprimer, base de données comprise | `docker compose down -v` |

### Tester l'API

Le fichier [`backend/request.http`](backend/request.http) contient les requêtes de test de toutes les routes, dont les tests de sécurité (titres `### Sécurité — …`). Il s'utilise avec l'extension **REST Client** de VS Code : cliquer sur « Send Request » au-dessus de chaque requête. Commencer par les requêtes « Connexion d'un USER » et « Connexion d'un ADMIN », qui enregistrent les tokens utilisés par les suivantes.

---

## 2. Comptes de test

Créés par le seed.

| Rôle | Email | Mot de passe | Particularité |
|---|---|---|---|
| ADMIN | `alexandre@motoluxe.fr` | `Admin1234` | |
| ADMIN | `nathan@motoluxe.fr` | `Admin1234` | |
| ADMIN | `ethan@motoluxe.fr` | `Admin1234` | |
| USER | `lucas.petit@mail.fr` | `User1234` | A des réservations dans plusieurs statuts |
| USER | `emma.durand@mail.fr` | `User1234` | |
| USER | `chloe.laurent@mail.fr` | `User1234` | |
| USER | `thomas.roux@mail.fr` | `User1234` | |
| USER | `leo.moreau@mail.fr` | `User1234` | Permis depuis un an : refusé sur les motos de plus de 900 cm³ |

Le seed crée aussi 6 marques, 15 motos, 11 réservations, 7 états des lieux et 6 entretiens. Quelques cas particuliers sont là pour la démonstration :
- la **Superveloce 800** n'est pas publiée, elle est donc invisible dans le catalogue public ;
- la **S 1000 RR** est en maintenance ;
- la **Fat Boy 114** est retirée de la location.

---

## 3. Fonctionnalités

### Visiteur
- **Catalogue** : filtres (marque, catégorie, prix), recherche, recherche par dates de disponibilité, tri et pagination.
- **Fiche moto** : galerie photos, caractéristiques, calendrier des disponibilités.
- Inscription et connexion.

### Client (USER)
- **Réserver** depuis la fiche moto. Le prix total est calculé par le serveur.
- **Mes réservations** : liste filtrable par statut, détail d'une réservation, annulation.
- **Mon profil** : modifier ses informations et son mot de passe (l'ancien est demandé).

### Administrateur (ADMIN)
- **Dashboard** : chiffre d'affaires par mois, taux d'occupation et motos les plus louées.
- **Réservations** : valider (confirmer ou refuser) les demandes en attente.
- **États des lieux** : départ, puis retour de chaque location. Le retour met à jour le kilométrage, et un dommage signalé passe la moto en maintenance.
- **Marques, Motos, Entretiens** : création, modification et suppression.
- **Utilisateurs** : liste, recherche et changement de rôle.

### Règles métier (vérifiées par le serveur)
- Pas de chevauchement de réservations sur une même moto, vérifié dans une transaction.
- Impossible de réserver une moto non publiée, en maintenance ou retirée.
- La date de début n'est pas dans le passé, la date de fin est après la date de début, et une location dure au plus 30 jours.
- Pour les motos de plus de 900 cm³, il faut le permis A depuis au moins 3 ans.
- Un client peut annuler une réservation en attente ou confirmée, jusqu'à 48 h avant le début.

### Interface selon le rôle
Le menu et les boutons d'action dépendent du rôle connecté. Un client qui tape une adresse `/admin/...` est renvoyé à l'accueil, et un visiteur est renvoyé vers la page de connexion. Ces protections du site ne sont qu'un confort d'affichage : **les droits sont vérifiés par l'API**, voir la section [Sécurité](#5-sécurité).

---

## 4. Composants génériques

Les trois composants sont écrits par l'équipe dans `frontend/src/components/`. Ils s'appuient sur les briques de [shadcn/ui](https://ui.shadcn.com/) (`Table`, `AlertDialog`, `Input`…).

### `<DataTable>` : tableau de données
Tableau configurable qui charge ses données depuis l'API, avec **tri, recherche et pagination faits par le serveur**.
- **Configuration** : l'adresse de l'API (`endpoint`), les colonnes (`columns` : libellé, rendu, colonne triable ou non), les filtres (`params`), le tri par défaut, une barre de recherche optionnelle (`searchable`) et des boutons d'action par ligne (`actions`).
- **Utilisé dans 6 pages** : Catalogue, admin Motos, Réservations, Utilisateurs, Entretiens et États des lieux.

### `<ConfirmModal>` : modale de confirmation
Fenêtre « Êtes-vous sûr ? » avant une action importante. Le bouton de confirmation peut être rouge pour une action destructrice, il affiche « Patientez… » pendant l'appel à l'API, et la modale montre l'erreur éventuelle.
- **Utilisée dans 6 pages** : annulation d'une réservation, refus d'une demande, suppression d'une marque, d'une moto ou d'un entretien, changement de rôle d'un utilisateur.

### `<FormBuilder>` : formulaire généré
Formulaire construit à partir d'une liste de champs : nom, libellé, type (`text`, `number`, `email`, `url`, `password`, `date`, `select`, `textarea`, `checkbox`) et règles (obligatoire, minimum, maximum, entier, format…).
- Il **valide les champs dans le navigateur** avant l'envoi.
- Il **affiche sous chaque champ les erreurs 422** renvoyées par l'API.
- **Utilisé dans 5 pages** : Profil, et les pages admin Marques, Motos, Entretiens et États des lieux.

---

## 5. Sécurité

### Rôles et droits
- Deux rôles : **USER** et **ADMIN**. Deux middlewares les vérifient sur chaque route protégée :
  - `checkAuth` vérifie le token JWT et relit l'utilisateur en base, ce qui rend un changement de rôle immédiat ;
  - `checkRole('ADMIN')` réserve une route aux administrateurs.
- **Un client n'accède qu'à ses propres données.** Les requêtes filtrent directement sur l'utilisateur du token (`where: { userId: req.user.id }`). La réservation d'un autre client répond **404**, comme si elle n'existait pas.
- **Personne ne modifie les données d'un autre.** Le profil d'un autre utilisateur répond 404, même pour un admin. Les routes d'administration répondent **403** à un client et **401** sans token.

### Pas de fuite de données
- Le mot de passe (haché avec bcrypt) n'est **jamais renvoyé**, grâce à trois protections :
  - le `defaultScope` du modèle User exclut la colonne `password` ;
  - la méthode `toJSON()` du modèle User supprime le champ avant chaque réponse ;
  - les `include` ne lisent que des champs listés.
- Le catalogue public ne montre ni les motos non publiées ni les données internes. Les disponibilités d'une moto ne donnent que des dates, sans aucune information sur les clients.
- Le login répond **avec le même message et dans le même temps**, que l'email existe ou non : on ne peut pas deviner quels comptes existent.
- En cas d'erreur interne, le client ne reçoit qu'un message générique, sans détail technique.

### Données envoyées par le client
- **Pas d'affectation de masse** : chaque route liste les champs qu'elle accepte.
  - Le `role` ne peut pas être choisi à l'inscription ni modifié par son propriétaire.
  - Le `userId` d'une réservation vient toujours du token.
  - Le **prix total** et le **statut** d'une réservation sont fixés par le serveur, jamais lus dans la requête.
- **Filtres et tris en liste blanche** : les paramètres d'URL inconnus sont ignorés, et un tri sur un champ non prévu répond 400.
- Des données invalides donnent **422**, avec le détail par champ. Des paramètres mal formés donnent **400** : un paramètre en double, une date qui n'existe pas, un id invalide ne font jamais planter le serveur.
- Les emails sont enregistrés en minuscules, pour qu'une même adresse ne crée pas deux comptes.

### Configuration
- Le secret JWT et le mot de passe de la base sont dans `.env`, qui n'est **pas versionné**. Seul le modèle `.env.example` l'est.
- Les tokens expirent après 2 h, et seul l'algorithme `HS256` est accepté.
- CORS n'autorise que l'adresse du site.

### Tests de sécurité
Ils sont dans `backend/request.http`, sous les titres `### Sécurité — …`. Ils couvrent notamment :
- un client qui lit ou annule la réservation d'un autre → 404 ;
- un client qui appelle une route admin → 403, et sans token → 401 ;
- un token modifié à la main → 401 ;
- une inscription avec `"role": "ADMIN"` → compte créé en USER ;
- une réservation envoyée avec un faux prix, un faux statut ou le `userId` d'un autre → champs ignorés ;
- une réservation qui en chevauche une autre → 409 ;
- l'absence du champ `password` dans toutes les réponses qui contiennent un utilisateur.

---

## 6. Routes de l'API

Toutes les routes sont préfixées par `/api`. Les listes sont paginées avec `page` et `itemsPerPage`, et triées avec `sort` (préfixe `-` pour l'ordre décroissant, par exemple `sort=-dailyPrice`). Elles répondent `{ data, total }`.

### Authentification et utilisateurs
| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/security/login` | Public | Connexion, renvoie `{ token }` |
| POST | `/users` | Public | Inscription (toujours en USER) |
| GET | `/users/:id` | Connecté | Son propre profil (un admin peut lire tout le monde) |
| PATCH | `/users/:id` | Connecté | Modifier son propre profil (ni l'email ni le rôle) |
| GET | `/users?role=&search=` | ADMIN | Liste des utilisateurs |
| PATCH | `/users/:id/role` | ADMIN | Changer le rôle d'un utilisateur |

### Catalogue
| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/brands` · `/brands/:id` | Public | Marques |
| POST · PUT · DELETE | `/brands` · `/brands/:id` | ADMIN | Gestion des marques |
| GET | `/motorcycles?brand=&category=&minPrice=&maxPrice=&search=&available_from=&available_to=` | Public | Catalogue (motos publiées uniquement) |
| GET | `/motorcycles/:id` | Public | Fiche d'une moto |
| GET | `/motorcycles/:id/availability` | Public | Périodes déjà réservées (dates uniquement) |
| POST · PUT · DELETE | `/motorcycles` · `/motorcycles/:id` | ADMIN | Gestion des motos |
| PATCH | `/motorcycles/:id/status` | ADMIN | Disponible, en maintenance ou retirée |

### Réservations du client
| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/reservations?status=` | Connecté | Ses propres réservations |
| POST | `/reservations` | Connecté | Réserver une moto |
| GET | `/reservations/:id` | Connecté | Détail d'une de ses réservations |
| PATCH | `/reservations/:id/cancel` | Connecté | Annuler une de ses réservations |

### Administration
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/admin/motorcycles?status=&isPublished=&brand=&search=` | Toutes les motos, publiées ou non |
| GET | `/admin/reservations?status=&userId=&motorcycleId=&search=` | Toutes les réservations |
| PATCH | `/admin/reservations/:id/status` | Confirmer ou refuser une demande |
| POST | `/admin/reservations/:id/usage-logs` | État des lieux de départ ou de retour |
| GET | `/admin/motorcycles/:id/usage-logs?type=&damageReported=` | Historique des états des lieux d'une moto |
| GET · POST | `/admin/motorcycles/:id/maintenances` | Entretiens d'une moto |
| PUT · DELETE | `/admin/motorcycles/:id/maintenances/:maintenanceId` | Modifier ou supprimer un entretien |
| GET | `/admin/stats` | Statistiques du dashboard |

### Codes de réponse
| Code | Signification |
|---|---|
| `200` / `201` / `204` | Succès, création, suppression |
| `400` | Paramètre invalide (filtre, tri, date) |
| `401` | Pas connecté, ou token invalide ou expiré |
| `403` | Connecté, mais action réservée aux administrateurs |
| `404` | Introuvable, ou appartient à un autre utilisateur |
| `409` | Conflit : dates déjà réservées, email déjà utilisé, changement de statut impossible |
| `422` | Données invalides, avec le détail par champ |

---

