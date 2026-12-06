# Profa — Documentation technique

> Version de l'application : **V2.7** (backend `profa-backend 2.0.0`, frontend `profa-frontend 2.0.0`).
> Dernière mise à jour : décembre 2026.

Profa est une plateforme éducative pour le Mali et l'Afrique de l'Ouest. Elle sert deux types de clients :
- **B2C :** des parents ou des élèves trouvent un enseignant particulier, réservent un cours et paient en Mobile Money.
- **B2B :** des écoles publient des offres d'emploi et gèrent les candidatures des enseignants.

---

## Sommaire

1. [Vue d'ensemble de l'architecture](#1-vue-densemble-de-larchitecture)
2. [Pile technique](#2-pile-technique)
3. [Organisation du dépôt](#3-organisation-du-dépôt)
4. [Backend (Spring Boot)](#4-backend-spring-boot)
5. [Sécurité](#5-sécurité)
6. [Base de données](#6-base-de-données)
7. [Référence de l'API REST](#7-référence-de-lapi-rest)
8. [Messagerie temps réel (WebSocket/STOMP)](#8-messagerie-temps-réel-websocketstomp)
9. [Règles métier](#9-règles-métier)
10. [Frontend (Angular)](#10-frontend-angular)
11. [Configuration (variables d'environnement)](#11-configuration-variables-denvironnement)
12. [Développement local](#12-développement-local)
13. [Déploiement](#13-déploiement)
14. [Exploitation et dépannage](#14-exploitation-et-dépannage)
15. [Limites connues et pistes d'évolution](#15-limites-connues-et-pistes-dévolution)

---

## 1. Vue d'ensemble de l'architecture

```
 Navigateur / PWA (Angular 20)
        │  HTTPS (JSON, JWT Bearer)        WebSocket STOMP (/ws)
        ▼                                         ▼
 ┌──────────────────────────────────────────────────────┐
 │  API Spring Boot 3.5 (Java 21) — stateless            │
 │  JwtFilter → RateLimitFilter → contrôleurs REST       │
 │  Services métier · JPA/Hibernate · Flyway             │
 └──────────────────────────────────────────────────────┘
        │ JDBC (SSL)                    │ SMTP (optionnel)
        ▼                               ▼
   PostgreSQL 17                   Fournisseur e-mail
                                   (Brevo, Mailjet…)
        ▲
        │ Webhook HTTP (X-Webhook-Secret)
   Opérateurs de paiement (Orange Money, Moov, Wave…)
```

- **Frontend :** une SPA Angular servie comme site statique (Vercel, Render Static Site ou Nginx). Elle est installable en PWA grâce au service worker.
- **Backend :** une API REST sans état, en un seul déployable Docker. L'authentification se fait par jeton JWT. La messagerie instantanée passe par un broker STOMP en mémoire.
- **Base de données :** PostgreSQL. Le schéma est versionné par Flyway et Hibernate se contente de le valider (`ddl-auto: validate`).
- **Fichiers :** les pièces justificatives des enseignants (diplômes, casier judiciaire, etc.) sont stockées **dans la base**, dans la table `document_files` (5 Mo maximum par fichier).

### Environnements en production

| Composant | Hébergeur | Adresse |
|---|---|---|
| Frontend (principal) | Vercel, projet `profa-mali` | https://profa-mali.vercel.app |
| Frontend (historique) | Render Static Site `profa-frontend-v2` | https://profa-frontend-v2.onrender.com |
| Backend | Render Web Service (Docker, Francfort) `profa-backend` | https://profa-backend.onrender.com |
| Base de données | Neon Postgres `profa-db` (Francfort, offre gratuite) | Identifiants dans Vercel → Storage |

---

## 2. Pile technique

| Couche | Technologie | Version |
|---|---|---|
| Langage backend | Java | 21 |
| Framework backend | Spring Boot (Web, Security, Data JPA, Validation, WebSocket, Actuator, Mail) | 3.5.6 |
| Migrations | Flyway (`flyway-core`, `flyway-database-postgresql`) | géré par Spring Boot |
| Jetons | JJWT (`jjwt-api/impl/jackson`) | 0.12.7 |
| Base de données | PostgreSQL | 17 |
| Frontend | Angular (composants standalone, signaux, `@if`/`@for`) | 20.x |
| Langage frontend | TypeScript | 5.9 |
| PWA | `@angular/service-worker` | 20.x |
| Conteneurs | Docker, Docker Compose, Nginx 1.27 | — |
| Build | Maven 3.9 (backend), Node 22 + Angular CLI (frontend) | — |

---

## 3. Organisation du dépôt

```
profa/
├── backend/                     API Spring Boot
│   ├── Dockerfile               Build Maven puis image JRE 21 avec archive CDS
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/profa/      Code source, un package par domaine (voir §4)
│       └── resources/
│           ├── application.yml
│           └── db/migration/    V1 à V5 (Flyway)
├── frontend/                    Application Angular (source de référence)
│   ├── src/app/
│   │   ├── app.component.ts     Coquille : rail, en-tête, pied de page, mise à jour PWA
│   │   ├── app.routes.ts        Routes et gardes
│   │   ├── core/                Services transverses (API, auth, config, icônes, jauges)
│   │   ├── features/            auth/ (connexion, inscription, mots de passe) et admin/
│   │   └── pages/               Pages publiques et espace connecté
│   ├── src/styles.css           Système de design global (style « V35 »)
│   ├── ngsw-config.json         Configuration du service worker
│   └── vercel.json              Configuration du déploiement Vercel
├── src/, angular.json, package.json, Dockerfile, nginx.conf
│                                Copie du frontend à la racine (Render Static Site / Docker)
├── nginx/nginx.conf             Reverse proxy de la pile Docker Compose
├── docker-compose.yml           PostgreSQL + backend + frontend + Nginx
├── .env.example                 Modèle de variables d'environnement
├── docs/                        Documentation (ce fichier)
├── README.md, RENDER_DEPLOYMENT.md, PROFA_AUDIT_V2.1.md, PROFA_FRONTEND_PATCH.md
```

> **Attention :** le dossier `src/` à la racine est une **copie synchronisée** de `frontend/src/`. Toute modification du frontend doit être faite dans `frontend/src/`, puis recopiée à la racine tant que le site statique Render est conservé.

---

## 4. Backend (Spring Boot)

### 4.1 Découpage par domaine (`com.profa.*`)

| Package | Rôle | Éléments principaux |
|---|---|---|
| `auth` | Inscription, connexion, mot de passe oublié | `AuthController`, `PasswordResetService`, `PasswordResetToken` |
| `user` | Comptes, rôles, profil personnel, suppression RGPD | `User`, `Role`, `ProfileController`, `UserDeletionService` |
| `security` | JWT, filtres, CORS, cache de statut | `SecurityConfig`, `JwtFilter`, `JwtService`, `RateLimitFilter`, `UserStatusCache`, `CurrentUser` |
| `teacher` | Profils enseignants, recherche publique | `TeacherController`, `TeacherProfile`, `TeacherRepository` |
| `school` | Profils écoles | `SchoolController`, `SchoolProfile` |
| `course` | Demandes de cours (parent → enseignant) | `CourseRequestController`, `CourseRequest` |
| `booking` | Réservations de créneaux | `BookingController`, `Booking` |
| `payment` | Paiements et webhooks des opérateurs | `PaymentController`, `PaymentService`, `Payment` |
| `billing` | Abonnements écoles, commission, reversements, paramètres de la plateforme | `BillingService`, `PlatformSettings`, `SchoolSubscription`, `Payout` |
| `review` | Avis de 1 à 5 et notes moyennes | `ReviewController`, `RatingService`, `Review` |
| `job` | Offres d'emploi et candidatures (ATS) | `JobController`, `JobOffer`, `Application` |
| `messaging` | Conversations, messages, WebSocket | `MessagingController`, `ChatSocketController`, `MessagingService`, `WebSocketConfig` |
| `notification` | Notifications internes | `NotificationController`, `NotificationService` |
| `document` | Pièces justificatives et vérification | `DocumentController`, `DocumentService`, `TeacherDocument`, `DocumentFile` |
| `certification` | Quiz de certification, vidéos, signalements, suspension | `CertificationService`, `QuizQuestion`, `QuizAttempt`, `TeacherCertification`, `TeacherReport` |
| `favorite` | Enseignants favoris | `FavoriteController`, `Favorite` |
| `admin` | Back-office, journal d'audit, création de l'admin au démarrage | `AdminController`, `AuditLog`, `AdminBootstrap` |
| `common` | Erreurs, pagination, e-mails | `ApiExceptionHandler`, `PageResponse`, `MailService` |

### 4.2 Conventions

- **Préfixe des routes :** toutes les routes REST commencent par `/api/v1`.
- **Contrôle des rôles :** il est fait au niveau des méthodes, avec `@PreAuthorize("hasRole('…')")`.
- **Pagination :** les listes paginées renvoient un `PageResponse` (`content`, `totalElements`, numéro de page, etc.).
- **Erreurs :** elles sont centralisées dans `ApiExceptionHandler`. Les messages sont en français et peuvent être affichés tels quels à l'utilisateur.
- **Réponses compressées :** la compression gzip est activée au-delà de 1 Ko, pour les réseaux mobiles lents.
- **Démarrage rapide :** l'image Docker est construite avec une archive Class Data Sharing (`app.jsa`) et le ramasse-miettes série. Cela réduit le démarrage à froid après la mise en veille de l'offre gratuite Render.

### 4.3 Création automatique de l'administrateur

Au démarrage, `AdminBootstrap` vérifie `APP_BOOTSTRAP_ADMIN_EMAIL` et `APP_BOOTSTRAP_ADMIN_PASSWORD`. Si les deux variables sont renseignées et qu'aucun compte n'existe avec cet e-mail, il crée un compte `ADMIN`. Une base vide redevient ainsi administrable sans intervention SQL.

---

## 5. Sécurité

| Mécanisme | Détail |
|---|---|
| Authentification | JWT signé HMAC avec `JWT_SECRET` (32 caractères minimum). Durée de vie : `JWT_EXPIRATION_MS`, 1 h par défaut. |
| Mots de passe | Hachés avec BCrypt. |
| Sessions | Sans état (`SessionCreationPolicy.STATELESS`). CSRF est désactivé, car il n'y a pas de cookie de session. |
| Rôles | `PARENT`, `TEACHER`, `SCHOOL`, `ADMIN` (`com.profa.user.Role`). |
| Statut du compte | `JwtFilter` consulte `UserStatusCache`. Un compte désactivé par l'admin perd l'accès même si son jeton est encore valide. |
| Limitation de débit | `RateLimitFilter` sur `/api/v1/auth/*` : 10 requêtes par minute et par IP, sinon HTTP 429. Le compteur est propre à chaque instance. |
| CORS | Liste blanche **exacte** de `CORS_ALLOWED_ORIGINS`, séparée par des virgules. Méthodes autorisées : GET, POST, PUT, PATCH, DELETE et OPTIONS. Une nouvelle URL de frontend doit y être ajoutée. |
| Webhooks de paiement | Sans JWT. Ils sont authentifiés par l'en-tête `X-Webhook-Secret`, comparé à `PAYMENT_WEBHOOK_SECRET`. |
| WebSocket | La poignée de main `/ws` est publique. La trame STOMP `CONNECT` doit porter le JWT et elle est vérifiée dans `WebSocketConfig`, qui réserve aussi l’abonnement à une conversation à ses participants. |
| Audit | Les actions d'administration sont tracées dans `admin_audit_logs`, consultables via `GET /api/v1/admin/audit-logs`. |

**Routes publiques (sans jeton) :**
- `/api/v1/auth/**` et `/api/v1/public/**`
- `GET /api/v1/teachers`, `GET /api/v1/teachers/{id}` et `GET /api/v1/reviews/teacher/{id}`
- `POST /api/v1/payments/webhook/{provider}`
- `/actuator/health`, `/ws`, `/error`, et toutes les requêtes `OPTIONS`

**Toutes les autres routes exigent un jeton.**

**Côté client :**
- Le jeton est conservé dans `localStorage` (`profa_token`, `profa_user`).
- L'intercepteur `auth.interceptor.ts` ajoute l'en-tête `Authorization: Bearer …` à chaque requête.
- Sur une réponse 401, il vide la session et redirige vers `/connexion?next=…&expired=1`.

---

## 6. Base de données

### 6.1 Migrations Flyway

| Fichier | Contenu |
|---|---|
| `V1__init.sql` | Schéma initial (14 tables) : `roles`, `users`, `teacher_profiles`, `school_profiles`, `job_offers`, `applications`, `course_requests`, `bookings`, `reviews`, `conversations`, `messages`, `notifications`, `teacher_documents`, `payments` |
| `V2__marketplace.sql` | `favorites` et enrichissements de la place de marché |
| `V3__admin_documents_scale.sql` | `password_reset_tokens`, `document_files`, `admin_audit_logs`, index de performance |
| `V4__monetization.sql` | `platform_settings`, `school_subscriptions`, `payouts`, colonnes de commission |
| `V5__certification.sql` | `quiz_questions`, `quiz_attempts`, `teacher_certifications`, `teacher_reports` |

**Règles :**
- Ne **jamais** modifier une migration déjà appliquée.
- Toute évolution du schéma passe par un nouveau fichier `V6__description.sql`, `V7__…`, etc.
- Hibernate refuse de démarrer si les entités et le schéma divergent (`ddl-auto: validate`).

### 6.2 Modèle de données (simplifié)

```
users (role) ─┬─ teacher_profiles ─┬─ teacher_documents ── document_files
              │                    ├─ teacher_certifications / quiz_attempts
              │                    ├─ reviews (note 1–5)
              │                    └─ teacher_reports (signalements)
              ├─ school_profiles ──┬─ job_offers ── applications (← enseignant)
              │                    └─ school_subscriptions
              ├─ course_requests (parent → enseignant)
              ├─ bookings ── payments ── payouts (reversements enseignants)
              ├─ conversations ── messages
              ├─ notifications, favorites, password_reset_tokens
              └─ admin_audit_logs
platform_settings (ligne unique : commission, tarifs, règles du quiz)
quiz_questions (banque de questions par matière/niveau)
```

### 6.3 Connexion

- La chaîne JDBC est lue dans `SPRING_DATASOURCE_URL`. À défaut, elle est construite à partir de `POSTGRES_HOST`, `POSTGRES_PORT` et `POSTGRES_DB`.
- **Pour Neon :**
  - Utiliser l'hôte **direct** (`PGHOST_UNPOOLED`), pas celui du pooler. Flyway et Hikari ont besoin d'une connexion de session.
  - Ajouter `?sslmode=require` à la chaîne.
  - Exemple : `jdbc:postgresql://<PGHOST_UNPOOLED>/<PGDATABASE>?sslmode=require`
- **Pool Hikari :**
  - Taille maximale réglable par `DB_MAX_POOL_SIZE` (10 par défaut).
  - Nombre minimal de connexions au repos réglable par `DB_MIN_IDLE` (2 par défaut).
  - Durée de vie maximale d'une connexion : 25 min.

---

## 7. Référence de l'API REST

Notation :
- 🔓 : route publique.
- 🔒 : utilisateur authentifié.
- `[RÔLE]` : rôle exigé.

### Authentification — `/api/v1/auth`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/register` | 🔓 | Créer un compte (rôles `PARENT`, `TEACHER` ou `SCHOOL`) |
| POST | `/login` | 🔓 | Connexion. Renvoie le jeton et l'utilisateur |
| POST | `/forgot-password` | 🔓 | Envoie un lien de réinitialisation par e-mail (si SMTP est configuré) |
| POST | `/reset-password` | 🔓 | Définit un nouveau mot de passe à partir du jeton reçu |

### Profil personnel — `/api/v1/profile`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/` | 🔒 | Mon profil |
| PATCH | `/` | 🔒 | Modifier mon profil |
| PATCH | `/password` | 🔒 | Changer mon mot de passe |
| DELETE | `/` | 🔒 | Supprimer mon compte (confirmation par mot de passe) |

### Enseignants — `/api/v1/teachers`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/` | 🔓 | Recherche paginée. Filtres : `q`, `subject`, `level`, `city`, `mode`, `minRate`, `maxRate`, `verified`, `trial`, `certified`. Tris : `sort=relevance` et autres. Pagination : `page`, `size`. Cache de 30 s |
| GET | `/{id}` | 🔓 | Fiche publique |
| GET | `/me` | `[TEACHER]` | Mon profil enseignant |
| PUT | `/me` | `[TEACHER]` | Mettre à jour mon profil |

### Écoles — `/api/v1/schools`
| GET / PUT | `/me` | `[SCHOOL]` | Lire ou modifier mon profil d'école |
|---|---|---|---|

### Demandes de cours — `/api/v1/course-requests`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/` | 🔒 | Mes demandes (envoyées ou reçues) |
| POST | `/` | `[PARENT]` | Envoyer une demande à un enseignant |
| PATCH | `/{id}/status` | 🔒 | Accepter, refuser ou annuler |

### Réservations — `/api/v1/bookings`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/` | 🔒 | Mes réservations |
| POST | `/` | `[PARENT]` | Réserver un créneau |
| PATCH | `/{id}/status` | 🔒 | Changer le statut (confirmé, terminé, annulé…) |

### Paiements — `/api/v1/payments`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/mine` | 🔒 | Mes paiements |
| POST | `/` | `[PARENT]` | Initier un paiement (Orange Money, Moov, Wave, espèces) |
| POST | `/webhook/{provider}` | 🔓 + `X-Webhook-Secret` | Rappel de l'opérateur (voir §9.2) |

### Facturation — `/api/v1`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/public/pricing` | 🔓 | Grille tarifaire publique |
| GET | `/billing/school` | `[SCHOOL]` | Mon abonnement |
| POST | `/billing/school/subscriptions` | `[SCHOOL]` | Souscrire (Standard ou Premium) |
| DELETE | `/billing/school/subscriptions/{id}` | `[SCHOOL]` | Résilier |
| GET | `/billing/teacher` | `[TEACHER]` | Mes gains, la commission retenue et mes reversements |

### Avis — `/api/v1/reviews`
| GET | `/teacher/{teacherId}` | 🔓 | Avis d'un enseignant |
|---|---|---|---|
| POST | `/` | `[PARENT]` | Laisser un avis (1 à 5) |

### Emplois — `/api/v1/jobs`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/` | `[TEACHER, SCHOOL, ADMIN]` | Offres ouvertes |
| GET | `/{id}` | `[TEACHER, SCHOOL, ADMIN]` | Détail d'une offre |
| GET | `/mine` | `[SCHOOL]` | Mes offres |
| POST | `/` | `[SCHOOL]` | Publier une offre |
| PATCH | `/{id}/status` | `[SCHOOL, ADMIN]` | Ouvrir ou fermer une offre |
| POST | `/{id}/apply` | `[TEACHER]` | Postuler |
| GET | `/applications/mine` | `[TEACHER]` | Mes candidatures |
| GET | `/{id}/applications` | `[SCHOOL, ADMIN]` | Candidatures reçues pour une offre |
| PATCH | `/applications/{id}` | `[SCHOOL, ADMIN]` | Faire avancer une candidature (ATS) |

### Documents — `/api/v1/documents`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/mine` | `[TEACHER]` | Mes pièces |
| GET | `/requirements` | `[TEACHER]` | Pièces exigées |
| POST | `/` (multipart) | `[TEACHER]` | Téléverser une pièce (5 Mo maximum) |
| DELETE | `/{id}` | `[TEACHER]` | Supprimer une pièce |
| GET | `/teacher/{teacherUserId}` | 🔒 | Pièces d'un enseignant (selon les droits) |
| GET | `/{id}/file` | 🔒 | Télécharger le fichier |

### Certification — `/api/v1`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/certification/status` | `[TEACHER]` | Catalogue des tests et résultats |
| POST | `/certification/attempts` | `[TEACHER]` | Démarrer un test chronométré |
| POST | `/certification/attempts/{id}/submit` | `[TEACHER]` | Soumettre les réponses |
| POST | `/reports` | `[PARENT, SCHOOL]` | Signaler un enseignant |

### Messagerie — `/api/v1/messaging`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/conversations` | 🔒 | Mes conversations |
| POST | `/conversations` | 🔒 | Ouvrir une conversation |
| GET | `/conversations/{id}/messages` | 🔒 | Historique |
| POST | `/messages` | 🔒 | Envoyer un message (repli REST) |
| GET | `/unread-count` | 🔒 | Nombre de messages non lus |

### Notifications, favoris
| Méthode | Route | Accès | Description |
|---|---|---|---|
| GET | `/api/v1/notifications` | 🔒 | Mes notifications |
| GET | `/api/v1/notifications/unread-count` | 🔒 | Nombre de notifications non lues |
| PATCH | `/api/v1/notifications/{id}/read`, `/read-all` | 🔒 | Marquer comme lu |
| GET | `/api/v1/favorites` | 🔒 | Identifiants des enseignants favoris |
| POST / DELETE | `/api/v1/favorites/{teacherUserId}` | 🔒 | Ajouter ou retirer un favori |

### Administration — `/api/v1/admin` `[ADMIN]`
| Domaine | Routes |
|---|---|
| Tableau de bord | `GET /stats` |
| Utilisateurs | `GET/POST /users`, `PUT /users/{id}`, `PATCH /users/{id}/enabled \| /verified \| /role`, `POST /users/{id}/reset-link`, `DELETE /users/{id}` |
| Enseignants | `GET /teachers`, `PATCH /teachers/{id}/verify \| /unverify` |
| Documents | `GET /documents`, `PATCH /documents/{id}` (approuver ou rejeter) |
| Écoles, offres, candidatures | `GET /schools`, `GET /jobs`, `PATCH /jobs/{id}/status`, `DELETE /jobs/{id}`, `GET /applications`, `PATCH /applications/{id}/status` |
| Cours et paiements | `GET /course-requests`, `GET /bookings`, `PATCH /bookings/{id}/status`, `GET /payments`, `PATCH /payments/{id}/status` |
| Modération | `GET /reviews`, `DELETE /reviews/{id}`, `GET /audit-logs` |
| Facturation (`/admin/billing`) | `GET/PUT /settings`, `GET /overview`, `GET /subscriptions`, `PATCH /subscriptions/{id}`, `GET /balances`, `GET/POST /payouts` |
| Certification (`/admin/certification`) | `GET/PUT /settings`, `GET /overview`, `GET/POST /questions`, `PUT/DELETE /questions/{id}`, `POST /questions/import`, `GET /videos`, `PATCH /videos/{profileId}`, `GET /suspended`, `PATCH /teachers/{profileId}/suspension`, `GET /reports`, `PATCH /reports/{id}` |

### Supervision
| GET | `/actuator/health` (et `/liveness`, `/readiness`) | 🔓 | État de l'API et de la base |
|---|---|---|---|

---

## 8. Messagerie temps réel (WebSocket/STOMP)

| Élément | Valeur |
|---|---|
| Point de connexion | `/ws`. Les origines autorisées sont les mêmes que pour le CORS |
| Authentification | En-tête `Authorization: Bearer <jwt>` sur la trame STOMP `CONNECT` |
| Envoi d'un message | Destination `/app/chat.send` |
| Abonnement | `/topic/conversation/{conversationId}` |
| Broker | `SimpleBroker` en mémoire. **Il ne fonctionne que sur une seule instance du backend** |

`MessagingService` enregistre chaque message en base avant de le diffuser. Le frontend peut aussi envoyer par REST (`POST /api/v1/messaging/messages`) quand la connexion WebSocket est indisponible.

---

## 9. Règles métier

### 9.1 Paramètres de la plateforme (`platform_settings`)

Ils sont modifiables par l'administrateur (`/api/v1/admin/billing/settings` et `/admin/certification/settings`) sans redéploiement.

| Paramètre | Défaut | Effet |
|---|---|---|
| Phase de lancement (monétisation désactivée) | activée | Tout est gratuit : ni commission, ni limites d'offre |
| `commissionRate` | 15 % | Commission prélevée sur les cours payés via Profa |
| Commission réduite (fidélité) | — | Elle s'applique quand l'enseignant atteint un certain nombre d'heures (`loyaltyHours`) données via Profa |
| `standardPrice` / `premiumPrice` | 25 000 / 50 000 FCFA par mois | Abonnements des écoles |
| `quizDurationMinutes` | 30 | Durée d'un test de certification |
| `quizPassScore` | 70 % | Score minimal pour réussir |
| `quizCooldownDays` | 30 | Délai avant de repasser un test échoué |
| Visibilité conditionnée au test | — | Si cette règle est active, un enseignant doit avoir réussi au moins un test pour apparaître publiquement |
| `suspendThreshold` | 3,5 / 5 | En dessous de cette note moyenne, l'enseignant peut être suspendu |
| Casier judiciaire pour les cours à domicile | — | Si cette règle est active, seuls les enseignants dont le casier est approuvé apparaissent pour le mode « domicile » |

### 9.2 Cycle de paiement

1. Le parent réserve un cours, puis initie un paiement (`PENDING`).
2. L'opérateur appelle `POST /api/v1/payments/webhook/{provider}` avec le secret partagé.
3. `PaymentService` normalise le statut reçu :
   - `SUCCESS`, `PAID`, `COMPLETED`… deviennent `CONFIRMED` ;
   - `FAILED`, `CANCELLED`, `EXPIRED`… deviennent `FAILED` ;
   - `REFUNDED` reste `REFUNDED` ;
   - toute autre valeur devient `PENDING`.
4. Un paiement `CONFIRMED` ne repasse **jamais** à `PENDING`.
5. Une confirmation déclenche deux opérations :
   - `BillingService.applySplit` calcule la part de la plateforme et celle de l'enseignant ;
   - la réservation liée est mise à jour, et les deux parties reçoivent une notification.
6. L'administrateur reverse ensuite les soldes aux enseignants (`/admin/billing/payouts`).

> Les connecteurs réels des opérateurs (Orange Money, Moov Money, Wave) restent à brancher. Le socle actuel fournit l'abstraction et le webhook.

### 9.3 Vérification et certification des enseignants

1. L'enseignant téléverse ses pièces. L'administrateur les approuve ou les rejette, puis peut attribuer le badge « Vérifié ».
2. L'enseignant passe des tests QCM chronométrés, par matière et par niveau. Les questions proviennent d'une banque gérée par l'admin, importable en masse.
3. Les vidéos de présentation sont modérées par l'admin.
4. Parents et écoles peuvent signaler un enseignant. L'admin traite les signalements et peut le suspendre.

### 9.4 Mot de passe oublié

- **Si SMTP est configuré** (`MAIL_HOST`) : un e-mail contenant un lien vers `APP_FRONTEND_URL/reinitialiser-mot-de-passe?token=…` est envoyé à l'utilisateur.
- **Sinon** : l'administrateur génère le lien (`POST /admin/users/{id}/reset-link`) et le transmet lui-même, par exemple par WhatsApp.

---

## 10. Frontend (Angular)

### 10.1 Structure

| Dossier / fichier | Rôle |
|---|---|
| `app.component.ts` | Coquille de l'application : rail latéral flottant (visiteurs et connectés), en-tête avec fil d'Ariane et recherche, pied de page, réveil du backend, mise à jour automatique de la PWA |
| `app.routes.ts` | Routes. L'accueil est chargé immédiatement ; les autres pages sont chargées à la demande puis préchargées en arrière-plan |
| `core/api.service.ts` | Client HTTP générique (`get`, `post`…) préfixé par `API_BASE_URL` |
| `core/config/api.config.ts` | Choix de l'URL de l'API selon l'hôte (voir §10.3) |
| `core/auth/` | `AuthService` (session, rôle, page d'accueil par rôle) et gardes (`authGuard`, `guestGuard`, `roleGuard`, `notParentGuard`) |
| `core/interceptors/auth.interceptor.ts` | Ajout du JWT, `ngsw-bypass` et gestion des 401 |
| `core/ring.component.ts`, `count-up.directive.ts` | Jauges circulaires et compteurs animés du design V35 |
| `core/icon.component.ts`, `logo.component.ts`, `labels.ts` | Icônes SVG, logo, listes de référence (matières, villes, niveaux) |
| `pages/` | Accueil, recherche d'enseignants, fiche enseignant, emplois, tarifs, « comment ça marche », tableau de bord, profil, messages, notifications, certification |
| `features/auth/` | Connexion, inscription, mot de passe oublié, réinitialisation |
| `features/admin/` | Back-office administrateur |
| `styles.css` | Système de design global |

### 10.2 Routes

| Chemin | Accès | Page |
|---|---|---|
| `/` | Public | Accueil (tableau de bord vitrine V35) |
| `/connexion`, `/inscription` | Visiteurs uniquement (`guestGuard`) | Authentification |
| `/mot-de-passe-oublie`, `/reinitialiser-mot-de-passe` | Public | Récupération de compte |
| `/enseignants`, `/enseignants/:id` | Public | Recherche et fiche d'un enseignant |
| `/tarifs`, `/comment-ca-marche` | Public | Pages d'information |
| `/emplois` | Tous sauf les parents (`notParentGuard`) | Offres d'emploi |
| `/certification` | `TEACHER` | Tests de certification |
| `/dashboard`, `/profil`, `/messages(/:id)`, `/notifications` | Connecté (`authGuard`) | Espace personnel |
| `/admin` | `ADMIN` | Administration |
| `**` | — | Redirection vers `/` |

### 10.3 Résolution de l'URL de l'API

| Hôte du frontend | API utilisée |
|---|---|
| `*.onrender.com` ou `*.vercel.app` | `https://profa-backend.onrender.com` |
| `localhost:4200` (`ng serve`) | `http://localhost:8080` |
| Autre (Docker/Nginx) | Même origine (`/api` passe par le proxy Nginx) |

> Pour un nom de domaine personnalisé (par exemple `profa.ml`), il faut faire **deux** choses : adapter l'expression régulière de `api.config.ts` et ajouter le domaine à `CORS_ALLOWED_ORIGINS`.

### 10.4 Système de design « V35 »

Il est défini dans `styles.css` et appliqué à toutes les pages, pour les visiteurs comme pour les utilisateurs connectés.
- **Fond et cartes :** fond en dégradé lavande, cartes « verre » (`backdrop-filter`, désactivé en dessous de 900 px pour préserver les performances).
- **Typographie :** titres accentués en *Instrument Serif* italique (classe `.serif`).
- **Navigation :** rail latéral flottant (`.rail`), en-tête `.app-top`, boutons pilule `.pill` / `.pill.dark`.
- **Composants du tableau de bord :** cartes KPI (`.kpi`) avec compteurs animés (`[countUp]`), cartes à jauge (`.ring-card` + `app-ring`), panneau d'actions `.monitor` et liste `.people`.
- **Responsive :** de 375 px (mobile) à 1440 px. Le rail devient une barre de navigation sur mobile.

### 10.5 PWA et mises à jour

- Le service worker est configuré par `ngsw-config.json`. Il met en cache la coquille et les ressources statiques. Les appels à l'API sont **toujours** envoyés au réseau, grâce au paramètre `ngsw-bypass`.
- `AppComponent.keepFresh()` gère les nouvelles versions :
  - il demande une vérification au démarrage et à chaque retour sur l'onglet ;
  - dès qu'une nouvelle version est téléchargée (`VERSION_READY`), il l'active et recharge la page.
- Sur Vercel, `index.html`, `ngsw.json` et `ngsw-worker.js` sont servis en `Cache-Control: no-cache` (voir `vercel.json`).

---

## 11. Configuration (variables d'environnement)

### Backend

| Variable | Obligatoire | Défaut | Rôle |
|---|---|---|---|
| `SPRING_DATASOURCE_URL` | Oui en production | construite depuis `POSTGRES_*` | Chaîne JDBC complète |
| `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` | Oui en production | `profa` / `profa` | Identifiants de la base |
| `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Docker Compose | `localhost`, `5432`, `profa`… | Alternative à `SPRING_DATASOURCE_*` |
| `JWT_SECRET` | **Oui** | valeur d'exemple, **à changer** | Clé de signature JWT (32 caractères minimum) |
| `JWT_EXPIRATION_MS` | Non | `3600000` (1 h) | Durée de vie du jeton |
| `CORS_ALLOWED_ORIGINS` | **Oui** | `http://localhost:4200,http://localhost` | Origines exactes du frontend, séparées par des virgules |
| `APP_FRONTEND_URL` | Recommandé | `https://profa-frontend-v2.onrender.com` | Base des liens envoyés par e-mail. **À passer sur l'URL Vercel** |
| `APP_BOOTSTRAP_ADMIN_EMAIL` / `APP_BOOTSTRAP_ADMIN_PASSWORD` | Recommandé | vide | Création automatique du premier administrateur |
| `PAYMENT_WEBHOOK_SECRET` | Oui si paiements réels | vide | Secret de l'en-tête `X-Webhook-Secret` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Non | e-mails désactivés | SMTP transactionnel |
| `PORT` / `SERVER_PORT` | Non | `8080` | Port d'écoute (Render fournit `PORT`) |
| `DB_MAX_POOL_SIZE`, `DB_MIN_IDLE`, `TOMCAT_MAX_THREADS` | Non | 10, 2, 200 | Dimensionnement |
| `JAVA_TOOL_OPTIONS` | Non | GC série, 75 % de la RAM | Réglage de la JVM (défini dans le Dockerfile) |

> Les secrets ne doivent **jamais** être versionnés. `.env.example` sert de modèle ; le fichier `.env` réel reste local.

### Frontend

Aucune variable d'environnement : l'URL de l'API est déterminée à l'exécution (voir §10.3).

---

## 12. Développement local

### Option A — pile complète avec Docker Compose
```bash
cp .env.example .env        # puis renseigner JWT_SECRET, POSTGRES_PASSWORD, admin…
docker compose up -d --build
# Application : http://localhost   (Nginx → frontend + /api → backend)
```

### Option B — services séparés
```bash
# 1. PostgreSQL local (base « profa », utilisateur « profa »)
# 2. Backend
cd backend
mvn spring-boot:run          # http://localhost:8080 ; Flyway applique les migrations
# 3. Frontend
cd frontend
npm install
npm start                    # http://localhost:4200 → API sur :8080
```

### Build de production du frontend
```bash
cd frontend && npm run build   # sortie : dist/profa/browser
```

---

## 13. Déploiement

### 13.1 Frontend sur Vercel (principal)

- **Projet :** `profa-mali`, relié au dépôt GitHub `Namoussa7/profa`.
- **Réglages :** répertoire racine `frontend`, branche `main`.
- **Déploiement :** automatique à chaque push sur `main`.
- **Configuration (`frontend/vercel.json`) :**
  - framework Angular, `npm install`, puis `npm run build` ;
  - sortie dans `dist/profa/browser` ;
  - réécriture SPA `/(.*)` → `/index.html` ;
  - `no-cache` sur la coquille PWA.

### 13.2 Backend sur Render

- **Service :** Web Service Docker `profa-backend`, région Francfort, offre gratuite.
- **Construction :** à partir de `backend/Dockerfile`.
- **Mise en veille :** l'offre gratuite endort le service après une période d'inactivité. Le premier appel suivant prend quelques dizaines de secondes, et le frontend envoie une requête de réveil au démarrage.
- **Après un changement de variables :** passer par **Environment → Save, rebuild, and deploy**.
- **Déploiement automatique :** si le push GitHub ne déclenche pas de déploiement, lancer **Manual Deploy → Deploy latest commit**, ou reconnecter le dépôt dans **Settings → Build & Deploy**.

### 13.3 Base de données Neon

- **Instance :** `profa-db`, créée via la Marketplace Vercel (Francfort, offre gratuite). Ses variables (`PGHOST_UNPOOLED`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`…) sont visibles dans Vercel → Storage → `profa-db` → onglet `.env.local`.
- **À reporter dans Render (`profa-backend` → Environment) :**
  - `SPRING_DATASOURCE_URL=jdbc:postgresql://<PGHOST_UNPOOLED>/<PGDATABASE>?sslmode=require`
  - `SPRING_DATASOURCE_USERNAME=<PGUSER>`
  - `SPRING_DATASOURCE_PASSWORD=<PGPASSWORD>`
- **Premier démarrage :** Flyway crée tout le schéma (V1 à V5), et `AdminBootstrap` crée l'administrateur.

### 13.4 Frontend sur Render (historique)

Le Static Site `profa-frontend-v2` construit la copie du frontend située à la racine du dépôt. Voir `RENDER_DEPLOYMENT.md` : règle de réécriture `/*` → `/index.html`, dossier de publication `dist/profa/browser`.

### 13.5 Liste de contrôle après déploiement

1. `GET https://profa-backend.onrender.com/actuator/health` → `{"status":"UP"}`.
2. Requête préliminaire CORS depuis l'URL du frontend vers `/api/v1/auth/login` → la réponse contient `Access-Control-Allow-Origin`.
3. Connexion administrateur sur le frontend, puis ouverture de `/admin`.
4. Recherche d'enseignants (`/enseignants`) et affichage des compteurs de l'accueil.
5. Envoi d'un message entre deux comptes : vérifier la réception en temps réel.

---

## 14. Exploitation et dépannage

| Symptôme | Cause probable | Action |
|---|---|---|
| Le backend ne démarre pas, avec `UnknownHostException` dans les logs | L'hôte de la base n'existe plus ou est mal saisi | Vérifier `SPRING_DATASOURCE_URL` dans Render, puis sauvegarder et redéployer |
| `FATAL: password authentication failed` | Identifiants Neon erronés | Recopier `PGUSER` et `PGPASSWORD` |
| `SSL required` / connexion refusée | `sslmode=require` absent | Ajouter le paramètre à l'URL JDBC |
| Hibernate « Schema-validation: missing column » | Entité modifiée sans migration | Ajouter une migration `V<n>__….sql` |
| Le navigateur indique « CORS error » | Origine absente de la liste blanche | Ajouter l'URL exacte (schéma, sans `/` final) à `CORS_ALLOWED_ORIGINS` |
| HTTP 429 à la connexion | Plus de 10 tentatives par minute | Attendre une minute |
| L'utilisateur voit encore l'ancienne version | Cache du service worker | Recharger la page (la mise à jour automatique s'en charge). En dernier recours, DevTools → Application → *Unregister* |
| Premier chargement très lent | Backend Render en veille | Normal sur l'offre gratuite. Passer à une offre payante ou programmer un ping |
| Les e-mails de réinitialisation ne partent pas | `MAIL_HOST` vide | Configurer SMTP, ou générer le lien depuis l'admin |

**Supervision :**
- Les sondes `/actuator/health/liveness` et `/readiness` sont disponibles.
- `/actuator/metrics` et `/actuator/info` sont exposés, mais ils exigent un jeton.
- Les logs sont consultables dans le tableau de bord Render (onglet **Logs**).

**Sauvegardes :** Neon conserve un historique de restauration limité sur l'offre gratuite. Il faut prévoir un `pg_dump` régulier pour les données de production.

---

## 15. Limites connues et pistes d'évolution

- **Paiements :** les connecteurs réels Orange Money, Moov et Wave ne sont pas implémentés. Seuls le webhook et la logique de partage existent.
- **Fichiers en base :** c'est simple, mais cela alourdit PostgreSQL. Pour monter en charge, il faudra migrer vers un stockage objet (S3, R2, Vercel Blob).
- **Mise à l'échelle horizontale :**
  - le limiteur de débit est propre à chaque instance ;
  - le broker STOMP est en mémoire ;
  - il faudra un broker externe (RabbitMQ ou Redis) et un limiteur partagé avant de lancer plusieurs instances du backend.
- **Jeton dans `localStorage` :** il est exposé en cas de faille XSS. Une évolution possible est le passage à un cookie `HttpOnly` avec une protection CSRF.
- **Jetons non révocables :** il n'y a pas de jeton de rafraîchissement. L'utilisateur est déconnecté au bout d'une heure, et un jeton émis ne peut pas être révoqué individuellement ; seule la désactivation du compte est prise en compte.
- **Tests :** aucun test automatisé n'est présent dans `backend/src/test`. Il faudrait ajouter des tests d'intégration (Testcontainers) et des tests de composants Angular.
- **Copie du frontend à la racine :** elle fait doublon avec `frontend/`. Il faudra la supprimer une fois Render Static Site abandonné au profit de Vercel.
- **SMS et WhatsApp :** ces canaux de notification restent à brancher.
