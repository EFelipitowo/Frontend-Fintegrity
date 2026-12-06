# Fintegrity – Frontend (Cooper Integrator)

Frontend de un **MVP** para una plataforma que centraliza la **información, el acceso y la postulación a convocatorias del ecosistema fintech**, y que además permite a la organización cliente entregar **asesorías** a las startups que acompaña.

> Proyecto desarrollado de forma freelance para una empresa que buscaba validar la idea de una plataforma única donde startups, patrocinadores (entidades que publican convocatorias) y el equipo administrador interactuaran en un mismo lugar. Este repositorio contiene únicamente el cliente web; consume una API REST en un repositorio aparte.

El nombre visible en la interfaz es **Cooper Integrator**.

---

## Contexto y problema

Las startups fintech suelen enterarse de fondos y convocatorias por canales dispersos, completan formularios repetitivos para cada una y no tienen una vista clara de su propio avance. Por el lado de la organización que las acompaña, la asesoría se hace de forma manual y sin trazabilidad.

La plataforma intenta resolver ambos lados:

- **Startups:** un solo perfil y un solo onboarding, desde el cual descubren convocatorias, postulan, suben documentos y reciben asesorías.
- **Patrocinadores:** publican y administran sus convocatorias, definen el formulario de postulación y revisan postulantes.
- **Equipo administrador (SuperAdmin):** controla empresas, cuentas, formularios, convocatorias, reportes de asesoría y postulaciones desde un panel central.

---

## Funcionalidades

### Cuentas y acceso
- Registro e inicio de sesión con email y contraseña (JWT).
- Verificación de correo, reenvío del correo de verificación y recuperación/restablecimiento de contraseña.
- Rutas protegidas según sesión y rol de plataforma (`SuperAdmin`).
- Expiración de sesión controlada de forma proactiva (al cargar la app, se decodifica el token) y reactiva (cualquier respuesta `401` de la API cierra la sesión).
- Al iniciar sesión, el flujo decide a dónde llevar al usuario: perfil de su empresa, onboarding pendiente, o **reclamo de una empresa** ya registrada previamente con su mismo correo.
- Configuración de cuenta: datos personales y cambio de contraseña.

### Onboarding de empresas
- Formulario por etapas, dinámico y generado a partir de una plantilla definida en el backend.
- Guardado automático de borrador en `localStorage` (respuestas y paso actual), separado por cuenta y empresa.
- Precarga de datos si la empresa ya existe; soporte de regiones y comunas de Chile, subida de archivos y fechas.
- Al enviar, se crea o actualiza la empresa y se alimenta su perfil público.

### Perfiles de empresa
- **Vista privada** (dueño) con pestañas: asesorías, convocatorias, información, onboarding, one-pager, documentos y dashboard.
- **Vista pública** de la empresa con información, one-pager y convocatorias.
- Edición de datos, logo y one-pager (PDF).
- Gestor de documentos por carpeta (finanzas, legales, negocio, producto): subir, descargar y eliminar.

### Convocatorias y patrocinadores
- Listado de patrocinadores con búsqueda, filtros y ordenamiento por cantidad de convocatorias.
- Listado de convocatorias con estado calculado (próxima, en curso, cerrada), búsqueda y filtros.
- Detalle de convocatoria: descripción, fechas, límite de beneficiarios, bases (enlace o PDF), patrocinadores, participantes y contacto.
- Para patrocinadores: **crear y editar convocatorias**, asociarles una plantilla de formulario de postulación y revisar los formularios recibidos (aceptar o rechazar).
- Para startups: postular mediante un **formulario dinámico** con datos de contacto y ver el detalle de lo enviado.

### Formularios dinámicos
- **Constructor de formularios** (secciones y preguntas ordenables) para crear y editar plantillas.
- Los mismos formularios se usan para onboarding y para postulaciones a convocatorias.

### Asesorías y reportes
- Reportes asociados a cada empresa, creados subiendo un documento o generados a partir del último onboarding.
- Pantalla de **revisión de reporte** con retroalimentación por pregunta, análisis estratégico (market fit, readiness, señales financieras y de ejecución), análisis de admisibilidad, necesidades de financiamiento, convocatorias recomendadas y hoja de ruta, todo editable por el asesor. El contenido del reporte lo produce el backend; el frontend lo normaliza, lo muestra y permite corregirlo.

### Panel de administración (`/admin`, solo SuperAdmin)
| Pestaña | Qué permite |
|---|---|
| Vista general | Resumen de empresas, cuentas y convocatorias |
| Empresas | Directorio de entidades, crear patrocinadores, activar/desactivar, gestionar membresías |
| Usuarios | Cuentas, roles, estado de verificación de correo, activar/suspender, vínculo con empresas |
| Formularios | Plantillas dinámicas, con la plantilla de onboarding destacada |
| Convocatorias | Crear/editar, mostrar u ocultar, eliminar, asignar formulario de postulación |
| Reportes | Asesorías y reportes del portafolio, con filtros y revisión |
| Postulaciones | Generador de postulaciones en lote para una empresa y lista de postulaciones |
| Prompts | Edición del prompt utilizado en la investigación de mercado |

---

## Stack

- **React 19** + **TypeScript 5.9**
- **Vite** (variante `rolldown-vite`) con plugin React SWC
- **React Router 7** (`react-router-dom`)
- **Tailwind CSS 4** (plugin oficial para Vite)
- **Recharts** para gráficos y **anime.js** para animaciones
- **jwt-decode** para leer el token de sesión
- **ESLint 9** con `typescript-eslint` y reglas de React Hooks

No se usa librería de estado global ni de fetching: la sesión vive en un `Context` de React y las llamadas HTTP pasan por una capa de servicio propia.

---

## Arquitectura

```
src/
├── App.tsx                  # Definición de rutas y guardia RequireAuth (por rol)
├── main.tsx                 # Punto de entrada
├── assets/pages/            # Vistas de página (Login, Onboarding, Perfil, Admin, etc.)
├── components/
│   ├── Admin/               # Pestañas del panel de administración
│   ├── Company/             # Tarjetas, grilla, documentos y modal de empresa
│   ├── Convocatoria/        # Detalle, barra lateral y modal de bases
│   ├── Profile/             # Vistas privada y pública de perfil, pestañas y cabecera
│   ├── Report/              # Modal de creación de reportes
│   ├── Sponsor/             # Tarjeta y gestor de convocatorias del patrocinador
│   ├── NavBar.tsx
│   └── OnePagerSection.tsx
├── context/
│   ├── AuthContext.tsx      # Login, registro, logout, validación de token
│   └── useAuth.tsx
├── services/api.ts          # Cliente HTTP (fetchWithAuth) y métodos por recurso
├── types/                   # Tipos compartidos
└── data/                    # Datos de ejemplo (mock) usados en vistas de prototipo
```

**Cómo se comunica con el backend**

- `src/services/api.ts` centraliza todas las llamadas. `fetchWithAuth` agrega el `Bearer` token, tolera respuestas de error en texto plano y emite un evento global `unauthorized` ante un `401`, que `AuthContext` escucha para cerrar la sesión.
- En desarrollo, las peticiones van a `/api`, y el servidor de Vite las reenvía al backend quitando el prefijo (ver `vite.config.ts`). Así se evitan problemas de CORS.
- En producción, la URL base sale de `VITE_API_URL`.
- Para el build, Vite separa el código en chunks (`react`, `router`, `charts`, `animations`, `vendor`).

---

## Rutas principales

| Ruta | Acceso | Vista |
|---|---|---|
| `/`, `/login` | Público | Inicio de sesión y registro |
| `/verify-email` | Público | Verificación de correo |
| `/reset-password` | Público | Recuperación de contraseña |
| `/onboarding` | Público* | Onboarding de empresa |
| `/profile/:id` | Sesión iniciada | Perfil de empresa (privado o público según el usuario) |
| `/convocatorias` | Sesión iniciada | Listado de convocatorias |
| `/convocatoria/:id` | Sesión iniciada | Detalle y gestión de convocatoria |
| `/convocatoria/:id/formulario/:formId` | Sesión iniciada | Detalle de un formulario recibido |
| `/form/:id` | Sesión iniciada | Formulario de postulación |
| `/patrocinadores`, `/patrocinador/:id` | Sesión iniciada | Listado y perfil de patrocinadores |
| `/reports/:id/review` | Sesión iniciada | Revisión de reporte de asesoría |
| `/forms/builder/:id` | Sesión iniciada | Constructor de formularios |
| `/settings` | Sesión iniciada | Configuración de cuenta |
| `/companies` | SuperAdmin | Directorio de empresas |
| `/admin` | SuperAdmin | Panel de administración (`?tab=...`) |
| `/admin/forms/builder/:id` | SuperAdmin | Constructor de formularios (admin) |

\* El onboarding está fuera de `RequireAuth`, pero depende de un usuario con sesión para cargar y enviar datos.

---

## Puesta en marcha

### Requisitos
- Node.js y npm (se recomienda una versión LTS reciente; el proyecto usa Vite 7 y React 19).
- Un backend de Fintegrity accesible (local o desplegado). El backend vive en otro repositorio.

### Instalación

```bash
git clone https://github.com/EFelipitowo/Frontend-Fintegrity.git
cd Frontend-Fintegrity
npm install
```

### Variables de entorno

Vite carga el archivo según el modo:

| Archivo | Modo | Uso |
|---|---|---|
| `.env.development` | `npm run dev` | Apunta a un backend local (`VITE_API_TARGET`, por defecto `http://localhost:3000`) |
| `.env.dev-prod` | `npm run dev:prod` | Servidor de desarrollo contra el backend desplegado |

| Variable | Dónde se usa | Descripción |
|---|---|---|
| `VITE_API_TARGET` | Proxy de `vite dev` | URL del backend al que se reenvía `/api` |
| `VITE_API_URL` | Build / producción | URL base de la API; también es el respaldo del proxy si falta `VITE_API_TARGET` |

Ajusta el puerto de `.env.development` al de tu backend local. Para un build de producción, define `VITE_API_URL` en el entorno de build.

### Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo con proxy a `VITE_API_TARGET` |
| `npm run dev:prod` | Servidor de desarrollo usando `.env.dev-prod` |
| `npm run build` | Chequeo de tipos (`tsc -b`) y build de producción en `dist/` |
| `npm run preview` | Sirve el build localmente |
| `npm run start` | `vite preview` en `0.0.0.0:$PORT`, pensado para plataformas tipo PaaS |
| `npm run lint` | ESLint sobre todo el proyecto |

---

## Estado del MVP y limitaciones conocidas

Este proyecto se construyó para validar la idea, y eso se nota en algunos puntos que conviene tener presentes:

- **Dashboard financiero:** la pestaña del perfil muestra un aviso de "en construcción". Existe un componente con gráficos (`CompanyDashboard`, con Recharts), pero solo se usa en una vista de prototipo alimentada con datos de ejemplo.
- **Vistas de prototipo no enlazadas:** `LandingPage`, `CompanyDetailPage` y `PublicProfilePage` están en el código pero no están conectadas a las rutas de `App.tsx`. `CompanyDetailPage` usa datos de `src/data/mockData.ts`.
- **Datos de respaldo:** `ConvocatoriaDetailPage` y `SponsorProfilePage` tienen datos de ejemplo que se muestran si falla la carga desde la API.
- **Rol del usuario en el cliente:** el rol `sponsor`/`company` de `AuthContext` se deduce de forma provisoria a partir del correo. La autorización real descansa en `platformRole` (del JWT) y en lo que valide el backend.
- **Sesión en `localStorage`:** el token se guarda ahí, lo cual es simple pero expone el token ante un XSS. Para producción conviene evaluar cookies `HttpOnly`.
- **Componentes grandes:** varias páginas superan las 1.000 líneas (por ejemplo `ReportReviewPage`, `ConvocatoriaDetailPage`, `ProfilePage`, `OnboardingPage`) y mezclan lógica y presentación; son los candidatos naturales a refactorizar.
- **Normalización defensiva de respuestas:** hay mucho código que acepta varias formas de respuesta de la API (`data.data`, `items`, snake_case y camelCase), reflejo de que el contrato con el backend fue evolucionando.
- **Sin tests automatizados.**

## Posibles próximos pasos

- Conectar el dashboard financiero a datos reales.
- Extraer hooks y subcomponentes de las páginas más grandes.
- Tipar y unificar el contrato de la API para eliminar la normalización defensiva.
- Agregar tests (unitarios y de flujos críticos: login, onboarding, postulación).
- Internacionalización y mejoras de accesibilidad.

---

## Repositorios relacionados

- Backend de la plataforma: repositorio independiente (API REST con autenticación JWT, empresas, convocatorias, formularios, archivos y reportes).
