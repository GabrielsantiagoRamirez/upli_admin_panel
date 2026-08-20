# CIERVO Front — UML de arquitectura

Documento generado a partir del código actual de `Ciervo-front` (Angular standalone + lazy `loadComponent`).

**Stack:** Angular · HttpClient · Firebase Storage · rutas en `app.routes.ts` · API en `core/admin-api/`

---

## 1. Vista de capas (package / deployment)

```mermaid
flowchart TB
  subgraph UI["Presentación"]
    PAdmin["pages/admin<br/>~75 pantallas"]
    POwner["Rutas /owner<br/>AdminLayout"]
    PStaff["Rutas /staff<br/>AdminLayout"]
    PMaster["pages/master<br/>12 pantallas"]
    Shared["shared/<br/>QR · move-review · media · locations"]
    Components["components/<br/>header · modal · map · loading"]
  end

  subgraph Guards["Guards"]
    AG["AuthGuardService"]
    SAG["superAdminGuard"]
    BOG["businessOwnerGuard"]
    BSG["businessStaffGuard"]
    SPG["staffPermissionGuard"]
    MG["masterGuard"]
    MOG["moveOnboardingFeatureGuard"]
  end

  subgraph Session["Sesión"]
    AdminSession["AdminSessionService<br/>accountKind + permissions"]
    UserSvc["UserService<br/>token cliente/master"]
    BizCtx["BusinessContextService<br/>negocio activo + módulos"]
    MemCtx["BusinessMembershipContextService<br/>plan / features"]
  end

  subgraph HTTP["HTTP pipeline"]
    GL["globalLoadingInterceptor"]
    AAI["adminAuthInterceptor"]
    MAI["masterAuthInterceptor"]
    AEI["apiEnvelopeInterceptor"]
  end

  subgraph API["core/admin-api (~57 servicios)"]
    AuthAPI["Auth / Session / Errors"]
    BizAPI["Businesses · Staff · Users · Enterprise"]
    DomAPI["Move · Movie · Kids · QR · Tickets<br/>Delivery · Promotions · Payments · Chat"]
  end

  subgraph Ext["Externos"]
    Backend["Backend CIERVO API"]
    Firebase["Firebase Storage"]
    Nominatim["Nominatim / Geocoding"]
  end

  PAdmin --> Guards
  POwner --> Guards
  PStaff --> Guards
  PMaster --> Guards
  Guards --> Session
  UI --> Shared
  UI --> Components
  UI --> API
  API --> HTTP
  HTTP --> Backend
  UI --> Firebase
  Shared --> Nominatim
```

---

## 2. Actores y casos de uso (por rol)

```mermaid
flowchart LR
  subgraph Actores
    SA((Superadmin<br/>PlatformAdmin))
    OW((Owner<br/>Dueño comercio))
    ST((Staff<br/>Empleado))
    CL((Cliente / Master<br/>Familia))
    PUB((Público))
  end

  subgraph Auth
    UC1[Login unificado /login]
    UC2[Login master /master/login]
    UC3[Registro comercio]
    UC4[Recuperar contraseña]
  end

  subgraph Plataforma
    UC5[Dashboard enterprise]
    UC6[Gestionar negocios / owners / users]
    UC7[Move: tarifas y conductores]
    UC8[Movie plataforma]
    UC9[Kids / Family admin]
    UC10[Finanzas · monetización · audit]
    UC11[Secure shipments]
  end

  subgraph Comercio
    UC12[Mis comercios]
    UC13[Staff y permisos]
    UC14[Promociones / marketplace]
    UC15[QR generar y escanear]
    UC16[Tickets organizador]
    UC17[Delivery]
    UC18[Pagos / NFC / chat]
    UC19[Movie por negocio]
  end

  subgraph Familia
    UC20[Dashboard kids]
    UC21[Dispositivos · reglas · seguridad]
    UC22[Solicitudes de pago]
    UC23[Cliente Movie]
  end

  PUB --> UC1
  PUB --> UC2
  PUB --> UC3
  PUB --> UC4

  SA --> UC1
  SA --> UC5
  SA --> UC6
  SA --> UC7
  SA --> UC8
  SA --> UC9
  SA --> UC10
  SA --> UC11

  OW --> UC1
  OW --> UC12
  OW --> UC13
  OW --> UC14
  OW --> UC15
  OW --> UC16
  OW --> UC17
  OW --> UC18
  OW --> UC19

  ST --> UC1
  ST --> UC15
  ST --> UC16
  ST --> UC17
  ST --> UC18

  CL --> UC2
  CL --> UC20
  CL --> UC21
  CL --> UC22
  CL --> UC23
```

---

## 3. Autenticación y roles (state / class)

```mermaid
classDiagram
  direction TB

  class AdminAuthService {
    +login()
    +refresh()
    +logout()
  }

  class AdminSessionService {
    +accountKind
    +permissions[]
    +businessId
    +isSuperAdmin()
    +isBusinessOwner()
    +isBusinessStaff()
    +hasPermission(key)
    +canAccessAdminPanel()
  }

  class LoginService {
    +clientLogin()
  }

  class UserService {
    +token cliente
    +sesión master
  }

  class MasterAuthService {
    +logout()
  }

  class AuthGuardService {
    +canActivate()
  }

  class SuperAdminGuards {
    +superAdminGuard
    +businessOwnerGuard
    +businessStaffGuard
    +staffPermissionGuard()
  }

  class MasterGuard {
    +masterGuard
  }

  AdminAuthService --> AdminSessionService : persiste sesión
  AuthGuardService --> AdminSessionService
  SuperAdminGuards --> AdminSessionService
  LoginService --> UserService
  MasterGuard --> UserService
  MasterAuthService --> UserService

  note for AdminSessionService "Prioridad:\n1 PlatformAdmin\n2 Staff\n3 Owner\nHome: /admin | /staff | /owner"
```

### Flujo post-login

```mermaid
sequenceDiagram
  actor U as Usuario
  participant L as LoginComponent
  participant A as AdminAuthService
  participant S as AdminSessionService
  participant R as Router

  U->>L: credenciales
  L->>A: login (auth/login · business · staff · admin)
  A->>S: guardar session + refresh
  alt accountKind = platformadmin / roleId 3
    S-->>R: /admin/dashboard
  else businessstaff / businessRoleId 2
    S-->>R: /staff
  else owner / businessRoleId 1
    S-->>R: /owner/dashboard
  end
```

### Master (cliente)

```mermaid
sequenceDiagram
  actor C as Cliente
  participant ML as master/login
  participant LS as LoginService
  participant US as UserService
  participant MG as masterGuard
  participant R as Router

  C->>ML: clientLogin
  ML->>LS: login
  LS->>US: token cliente
  C->>R: /master/*
  R->>MG: canActivate
  MG->>US: ¿sesión válida?
  MG-->>R: MasterLayout + children
```

---

## 4. Pipeline HTTP

```mermaid
flowchart LR
  Req["HttpClient request"] --> GL["1. globalLoadingInterceptor"]
  GL --> AAI["2. adminAuthInterceptor<br/>Bearer admin + refresh"]
  AAI --> MAI["3. masterAuthInterceptor<br/>Bearer cliente"]
  MAI --> AEI["4. apiEnvelopeInterceptor<br/>status:false → HttpError"]
  AEI --> API["Backend"]
```

---

## 5. Dominios de negocio (paquetes)

```mermaid
flowchart TB
  subgraph Platform["Plataforma /admin"]
    ENT[Enterprise Dashboard]
    BIZ[Businesses · Owners · Users · Staff]
    FIN[Payments · Monetization · Financial · Receipts]
    AUD[Audit · Content · Reviews · Vakupli]
    SHIP[Secure Shipments]
  end

  subgraph Move["CIERVO Move"]
    MF[Move Fares]
    MD[Move Drivers]
    MDD[Driver Detail + Onboarding]
    MR[shared/move-review]
    MMS[secure-move-media]
  end

  subgraph Movie["CIERVO Movie"]
    MM[Movies · Cinemas · Halls · Seats · Showtimes]
    MQS[Movie QR Scanner]
    MMC[Master Movie Client]
    MMH[Master Movie History]
  end

  subgraph Kids["Kids / Family"]
    KA[Kids Admin · QR Supervision]
    FP[Family Payments]
    FC[Family Chat]
    MK[Master Kids · Devices · Rules · Security]
    MPR[Payment Requests · Audit]
  end

  subgraph Commerce["Comercio Owner/Staff"]
    PROMO[Promotions · Marketplace]
    QR[QR Generator · Scanner]
    TIX[Organizer Tickets]
    DEL[Delivery · Delivery Config]
    CAT[Products · Ads · Bonuses · Bookings · Events · Services]
    PAY[Payments · NFC · Chat · Notifications]
  end

  MF --> MD --> MDD
  MDD --> MR
  MDD --> MMS
  MM --> MQS
  MMC --> MMH
  KA --> MK
  FP --> MPR
```

---

## 6. Mapa de rutas (jerarquía)

```mermaid
flowchart TB
  ROOT["/ → /login"] --> LOGIN["/login"]
  ROOT --> REC["/recover-password"]
  ROOT --> REG["/register-business"]
  ROOT --> MLOGIN["/master/login"]

  ROOT --> ADMIN["/admin<br/>AuthGuard + superAdminGuard<br/>AdminLayout"]
  ROOT --> OWNER["/owner<br/>AuthGuard + businessOwnerGuard<br/>AdminLayout"]
  ROOT --> STAFF["/staff<br/>AuthGuard + businessStaffGuard<br/>AdminLayout"]
  ROOT --> MASTER["/master<br/>masterGuard<br/>MasterLayout"]
  ROOT --> MDEEP["/movie/reservations/:id<br/>masterGuard"]

  ADMIN --> A1["dashboard · businesses · staff · users"]
  ADMIN --> A2["move/* · movie/* · kids/*"]
  ADMIN --> A3["qr-* · organizer-tickets · delivery*"]
  ADMIN --> A4["payments* · monetization · financial* · secure-shipments*"]
  ADMIN --> A5["promotions · marketplace · ads · bonuses · products"]
  ADMIN --> A6["chat · notifications · audit · reviews"]

  OWNER --> O1["dashboard · businesses/:id/*"]
  OWNER --> O2["movie · staff · services · events · tickets"]
  OWNER --> O3["promotions · marketplace · qr · delivery · payments"]

  STAFF --> S1["dashboard · módulos con staffPermissionGuard"]
  STAFF --> S2["qr · tickets · delivery · payments · movie-scanner"]

  MASTER --> M1["dashboard · kids* · payment-requests · audit"]
  MASTER --> M2["movie · movie/history"]
```

---

## 7. Servicios core por dominio (component diagram)

```mermaid
flowchart LR
  subgraph AuthSession["Auth / Sesión"]
    AdminAuth
    AdminSession
    MasterAuth
    ApiError
  end

  subgraph Context["Contexto"]
    BusinessContext
    BusinessMembershipContext
    NotificationBadge
    SecureShipmentBadge
  end

  subgraph MoveSvc["Move"]
    AdminMove
    AdminMoveOnboarding
    SecureMoveMedia
    MoveOnboardingStore
  end

  subgraph MovieSvc["Movie"]
    AdminMovie
    MasterMovie
    MasterMovieEvents
  end

  subgraph KidsSvc["Kids / Family"]
    AdminKids
    AdminKidsQr
    AdminFamilyPayments
    MasterKids
    KidsPaymentRealtime
    FamilyPaymentRealtime
    FamilyChat
  end

  subgraph OpsSvc["Ops comercio"]
    AdminQr
    AdminOrganizerTickets
    AdminBookings
    AdminEvents
    AdminDelivery
    AdminSecureShipment
    AdminPromotions
    AdminCatalog
    AdminAds
    AdminBonuses
    AdminProducts
  end

  subgraph PaySvc["Pagos / Finanzas"]
    AdminPayments
    AdminPaymentIntents
    AdminFinancial
    AdminMonetization
  end

  subgraph BizSvc["Negocios"]
    AdminBusinesses
    AdminBusinessOwners
    AdminBusinessStaff
    AdminUsers
    AdminBusinessEnterprise
    AdminDashboard
  end
```

---

## 8. Shared UI reutilizable

```mermaid
classDiagram
  class CiervoQrDisplay
  class CiervoQrShareContacts
  class CiervoQrResultCard
  class MoveReviewDialog
  class MoveStatusChip
  class MoveProgress
  class MoveConflictBanner
  class MoveExpiryBadge
  class MoveMissingReasons
  class SecureMoveMediaViewer
  class MediaUploader
  class PrivateMediaDirective
  class GeocodingService
  class CiervoReceiptView
  class AdminEntitySearch

  MoveReviewDialog --> MoveStatusChip
  MoveReviewDialog --> MoveProgress
  MoveReviewDialog --> SecureMoveMediaViewer
  SecureMoveMediaViewer --> SecureMoveMediaService
```

---

## 9. Modelo mental de permisos Owner/Staff

```mermaid
flowchart TB
  Login --> Session["AdminSessionService"]
  Session --> Kind{"accountKind"}
  Kind -->|platformadmin| AdminMenu["Menú plataforma completo"]
  Kind -->|owner| OwnerFlow["BusinessContext + Membership modules"]
  Kind -->|staff| StaffFlow["permissions[] + staffPermissionGuard"]

  OwnerFlow --> Modules["enabled-modules / featureKey<br/>menu filtrado por vertical"]
  StaffFlow --> Perms["ej: qr.scan · payments.view<br/>events.checkin · tickets.validate"]
```

---

## 10. Resumen cuantitativo

| Área | Cantidad aprox. |
|------|-----------------|
| Páginas admin (carpetas) | ~75 |
| Pantallas master | 12 |
| Servicios `core/admin-api` | ~57 |
| Servicios legacy `services/` | ~15 |
| Interceptors | 4 |
| Guards | 7 |
| Áreas de ruta | `/admin` · `/owner` · `/staff` · `/master` |

---

## 11. Notas

1. El router actual está centrado en **panel admin/owner/staff** + **master**. Existen páginas legacy (`home`, `club*`, `booking`…) en disco que no están cableadas en `app.routes.ts`.
2. Owner y Staff comparten `AdminLayoutComponent`; el menú se adapta por rol, negocio activo y módulos del plan.
3. Superadmin, Owner y Staff son **mutuamente excluyentes** en los guards; un rol que entra al área de otro es redirigido a su dashboard.
4. Move onboarding v2 depende del feature flag `environment.features.moveDriverOnboardingV2` (`moveOnboardingFeatureGuard`).

---

*Fuente: `src/app/app.routes.ts`, `src/app/app.config.ts`, `src/app/core/admin-api/`, `src/app/pages/`.*
