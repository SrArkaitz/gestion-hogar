# gestion-hogar

Aplicación para gestionar el hogar: tareas, notas, ideas, compra, recetas, gastos, calendario, inventario y mantenimiento. El diseño completo y la hoja de ruta están en [`docs/DESIGN.md`](docs/DESIGN.md).

Ya funcionan las cuentas y las casas (registro, login, varias casas por persona con administradores, invitaciones por enlace y selector de casa), el tablero de Tareas con tareas recurrentes, el calendario con cumpleaños, las notas de la casa, el módulo de Ideas, la lista de la compra, las recetas con menú semanal, los gastos y facturas, la app instalable (PWA), los avisos push y adornos en las fiestas. Cada casa elige qué secciones usa.

- **Frontend:** Angular 20 (componentes standalone, signals, router con un módulo de rutas por sección)
- **Backend:** NestJS 11 + Prisma 7 sobre SQLite
- **Tipos comunes:** paquete `@hogar/shared`, usado por las dos partes
- **Despliegue:** un único contenedor Docker que sirve la API en `/api` y la web compilada

```
gestion-hogar/
├── shared/            @hogar/shared: tipos y constantes (estados, prioridades…)
├── backend/           NestJS
│   ├── prisma/        schema.prisma y migraciones
│   └── src/           un módulo Nest por cada módulo de la app
├── frontend/          Angular
│   └── src/app/       un módulo de rutas por cada módulo de la app (tasks/, ideas/…)
├── docs/              documento de diseño
├── Dockerfile
└── docker-compose.yml
```

El repositorio usa **npm workspaces**: todo se instala desde la raíz y hay un único `package-lock.json`.

## Desarrollo en local

Necesitas Node.js 22 o superior.

```bash
# Una sola vez
npm install
cp backend/.env.example backend/.env
npm run db:migrate              # crea backend/data/hogar.db con las tablas

# Terminal 1: API en http://localhost:3000
npm run dev:api

# Terminal 2: web en http://localhost:4200
npm run dev:web
```

El frontend redirige las llamadas a `/api` hacia el backend (ver `frontend/proxy.conf.json`). El frontend lee `shared/` directamente del código fuente. El backend usa la versión compilada (`shared/dist`), así que, si cambias algo en `shared/`, reinicia `npm run dev:api`.

### Cambios en la base de datos

1. Edita `backend/prisma/schema.prisma`.
2. Crea y aplica la migración: `npm run db:migrate -- --name descripcion-corta`.
3. Sube a git la carpeta nueva de `backend/prisma/migrations/`.

El cliente de Prisma se genera en `backend/src/generated/` al compilar o arrancar el backend. Esa carpeta no se sube a git.

## Despliegue en el servidor (Docker)

La guía paso a paso para publicarla en un dominio propio (Portainer y Cloudflare Tunnel) está en [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md): Portainer, Cloudflare Tunnel, cookie segura, acceso con Google, copias de seguridad y Cloudflare Access.

En resumen:

- El contenedor aplica las migraciones pendientes cada vez que arranca, así que basta con reconstruirlo para actualizar.
- Hace una copia de la base de datos cada día a las 03:30 y guarda las últimas 14.
- La configuración (`COOKIE_SECURE`, `PUBLIC_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`…) se pone en las *Environment variables* del stack de Portainer, no en el repositorio.
- `COOKIE_SECURE` es `false` si no se define, para poder iniciar sesión por `http://IP:8085`. Ponlo a `true` cuando solo entres por HTTPS.

### Por terminal

```bash
git clone https://github.com/SrArkaitz/gestion-hogar.git
cd gestion-hogar
docker compose up -d --build
```

La web queda en `http://IP-DEL-SERVIDOR:8085`. Para actualizar:

```bash
git pull
docker compose up -d --build
```

La base de datos vive en el volumen de Docker `gestion-hogar-data` (`/app/data/hogar.db` dentro del contenedor), las fotos de las recetas en `/app/data/photos`, los archivos de los equipos (manuales, facturas) en `/app/data/files` y las copias diarias (base de datos, fotos y archivos) en `/app/data/backups`. El puerto se cambia en `docker-compose.yml` (`"8085:3000"`).

## API

Todas las rutas piden sesión salvo las marcadas como públicas. La sesión va en la cookie `hogar_sesion`. Las rutas con `:householdId` solo responden a miembros de esa casa; las marcadas *admin*, solo a sus administradores.

| Método | Ruta | Qué hace |
|--------|------|----------|
| GET    | `/api/health` | Comprueba que la API y la base de datos responden (pública) |
| POST   | `/api/auth/register` | Crea una cuenta e inicia sesión (pública) |
| POST   | `/api/auth/login` | Inicia sesión (pública) |
| POST   | `/api/auth/logout` | Cierra la sesión (pública) |
| GET    | `/api/auth/me` | Usuario actual, sus casas con su rol y sus formas de entrar |
| GET    | `/api/auth/providers` | Si el acceso con Google está configurado (pública) |
| GET    | `/api/auth/google` | Redirige a Google para entrar o registrarse; `?modo=conectar` lo conecta a la cuenta con sesión; `?volver=/ruta` (pública) |
| GET    | `/api/auth/google/callback` | Vuelta desde Google; redirige a la app, con `?error=…` si algo falla (pública) |
| DELETE | `/api/auth/google` | Desconecta Google (solo si la cuenta tiene contraseña) |
| PUT    | `/api/auth/password` | Cambia la contraseña (`{ "current", "password" }`; sin `current` si la cuenta aún no tenía) y cierra las demás sesiones (`{ "closed": n }`) |
| POST   | `/api/auth/logout-others` | Cierra la sesión en los demás dispositivos (`{ "closed": n }`) |
| POST   | `/api/households` | Crea una casa; quien la crea es administrador |
| GET    | `/api/households/:householdId` | Casa con sus miembros |
| PATCH  | `/api/households/:householdId` | Cambia el nombre (`name`) o las secciones ocultas (`hiddenModules`: `tareas`, `calendario`, `notas`, `ideas`, `compra`, `recetas`, `gastos`, `inventario`, `mantenimiento`) (admin) |
| PATCH  | `/api/households/:householdId/members/:userId` | Cambia el rol de un miembro (admin) |
| PATCH  | `/api/households/:householdId/members/:userId/color` | Cambia el color de un miembro (`{ "color": "verde" }`): el propio, o cualquiera si eres admin |
| DELETE | `/api/households/:householdId/members/:userId` | Salir de la casa, o sacar a alguien (admin) |
| GET    | `/api/households/:householdId/invitations` | Invitaciones pendientes (admin) |
| POST   | `/api/households/:householdId/invitations` | Crea un enlace de invitación (admin) |
| DELETE | `/api/households/:householdId/invitations/:id` | Anula una invitación (admin) |
| GET    | `/api/invitations/:token` | A qué casa invita un enlace (pública) |
| POST   | `/api/invitations/:token/accept` | Acepta la invitación |
| GET    | `/api/households/:householdId/tasks` | Tareas del hogar y tus tareas personales (`personal: true`), sin las archivadas. Con `?archived=1`, solo las archivadas |
| POST   | `/api/households/:householdId/tasks` | Crea una tarea (`personal: true` para que solo la veas tú) |
| PATCH  | `/api/households/:householdId/tasks/:id` | Cambia campos de una tarea (también moverla de columna) |
| DELETE | `/api/households/:householdId/tasks/:id` | Borra una tarea |
| POST   | `/api/households/:householdId/tasks/:id/archive` | Archiva una tarea hecha (las hechas se archivan solas a los 7 días) |
| POST   | `/api/households/:householdId/tasks/:id/unarchive` | La devuelve al tablero, en Hecho |
| GET    | `/api/households/:householdId/tasks/:id/comments` | Comentarios de una tarea, del más antiguo al más reciente (también `ideas/:id/comments`) |
| POST   | `/api/households/:householdId/tasks/:id/comments` | Comenta (`{ "text": "…" }`, hasta 1000 caracteres); avisa a quien está en la tarea |
| DELETE | `/api/households/:householdId/tasks/:id/comments/:commentId` | Borra un comentario (el tuyo, o cualquiera si eres administrador) |
| POST   | `/api/households/:householdId/tasks/archive-done` | Archiva todas las hechas de un tablero (`{ "personal": true }` para el de personales) |
| POST   | `/api/households/:householdId/tasks/:id/checklist/:itemId` | Tacha o destacha una cosa de su lista (`{ "done": true }`); la lista entera se cambia con PATCH (`checklist`: `[{ "id"?, "text", "done" }]`, hasta 30) |
| GET    | `/api/households/:householdId/recurring` | Tareas recurrentes de la casa |
| POST   | `/api/households/:householdId/recurring` | Crea una (`checklist`: textos de la lista que llevará cada tarea); si empieza hoy, crea ya su tarea |
| PATCH  | `/api/households/:householdId/recurring/:id` | Edita, pausa (`{ "active": false }`) o reactiva |
| DELETE | `/api/households/:householdId/recurring/:id` | Borra la plantilla; las tareas que creó se quedan |
| GET    | `/api/households/:householdId/shopping/items` | Lista de la compra |
| POST   | `/api/households/:householdId/shopping/items` | Añade (`name`, `quantity`, `section` opcionales); si ya está, no lo repite |
| PATCH  | `/api/households/:householdId/shopping/items/:id` | Cambia nombre, cantidad, sección o `done` (en el carro) |
| DELETE | `/api/households/:householdId/shopping/items/:id` | Quita un artículo |
| POST   | `/api/households/:householdId/shopping/items/clear-done` | Quita todo lo que está en el carro |
| PUT    | `/api/households/:householdId/shopping/items/:id/photo` | Pone una foto al artículo (la imagen en el cuerpo: JPG, PNG o WebP) |
| DELETE | `/api/households/:householdId/shopping/items/:id/photo` | Le quita la foto |
| GET    | `/api/households/:householdId/shopping/items/:id/photo` | La foto del artículo |
| GET    | `/api/households/:householdId/shopping/products` | Productos ya comprados, de los más habituales a los menos |
| DELETE | `/api/households/:householdId/shopping/products/:key` | Olvida un producto para que no se sugiera |
| POST   | `/api/households/:householdId/shopping/items/bulk` | Añade varios (`{ "items": [{ "name", "quantity" }] }`); suma cantidades con lo que ya hubiera |
| GET    | `/api/households/:householdId/recipes` | Mis recetas: las guardadas de la casa (`mine`, `saved`, `author`, `favorite`, `favoriteBy`, `source`) |
| GET    | `/api/households/:householdId/recipes/search` | Buscador (`?q=`, `kind`, `duration`): las de la casa y las públicas de otras, hasta 60 |
| GET    | `/api/households/:householdId/recipes/:id` | Una receta (de la casa o pública de otra) |
| POST   | `/api/households/:householdId/recipes` | Crea una receta y la guarda en Mis recetas (`private: true` para que solo la vea la casa; `source`, la web de origen). El nombre es único en toda la app (409 si ya existe) |
| POST   | `/api/households/:householdId/recipes/import` | Lee la receta de una web (`{ "url" }`) y la devuelve para revisarla, con la foto como data URL; no guarda nada |
| PUT    | `/api/households/:householdId/recipes/:id/saved` | La guarda en Mis recetas |
| DELETE | `/api/households/:householdId/recipes/:id/saved` | La quita de Mis recetas (y de favoritas) sin borrarla |
| PUT    | `/api/households/:householdId/recipes/:id/favorite` | La marca como favorita de la casa (y la guarda) |
| DELETE | `/api/households/:householdId/recipes/:id/favorite` | La quita de favoritas de la casa |
| PATCH  | `/api/households/:householdId/recipes/:id` | Edita (solo las de la casa); ingredientes y pasos se sustituyen enteros |
| DELETE | `/api/households/:householdId/recipes/:id` | Borra la receta, su foto y sus platos del menú |
| PUT    | `/api/households/:householdId/recipes/:id/photo` | Sube la foto: el cuerpo es la imagen (`image/jpeg`, `image/png` o `image/webp`, hasta 8 MB) |
| GET    | `/api/households/:householdId/recipes/:id/photo` | Descarga la foto |
| DELETE | `/api/households/:householdId/recipes/:id/photo` | Quita la foto |
| GET    | `/api/households/:householdId/menu?from=AAAA-MM-DD&to=AAAA-MM-DD` | Platos del menú entre dos fechas |
| POST   | `/api/households/:householdId/menu` | Pone un plato (`date`, `meal`: `comida` o `cena`, y `recipeId` con `servings`, o `title` si es un plato sin receta) |
| GET    | `/api/households/:householdId/menu/settings` | Ajustes del menú (`{ "inCalendar": true }`) |
| PUT    | `/api/households/:householdId/menu/settings` | Si los platos salen en el calendario (`{ "inCalendar": false }`) |
| PATCH  | `/api/households/:householdId/menu/:id` | Cambia raciones, día, comida o el nombre (`title`, solo si no lleva receta) |
| DELETE | `/api/households/:householdId/menu/:id` | Quita un plato |
| GET    | `/api/households/:householdId/expenses?from=AAAA-MM-DD&to=AAAA-MM-DD` | Gastos entre dos fechas |
| GET    | `/api/households/:householdId/expenses/balances` | Saldo de cada persona y pagos para quedar en paz |
| POST   | `/api/households/:householdId/expenses` | Apunta un gasto |
| PATCH  | `/api/households/:householdId/expenses/:id` | Edita un gasto (se envía entero; el reparto se recalcula) |
| DELETE | `/api/households/:householdId/expenses/:id` | Borra un gasto |
| GET    | `/api/households/:householdId/settlements?from=…&to=…` | Pagos entre personas entre dos fechas |
| POST   | `/api/households/:householdId/settlements` | Apunta un pago (`fromId`, `toId`, `amount`, `date`) |
| DELETE | `/api/households/:householdId/settlements/:id` | Borra un pago |
| GET    | `/api/households/:householdId/bills` | Facturas fijas |
| POST   | `/api/households/:householdId/bills` | Crea una (`name`, `amount` aproximado, `interval` en meses, `nextDue`) |
| PATCH  | `/api/households/:householdId/bills/:id` | Edita o pausa (`active`) |
| DELETE | `/api/households/:householdId/bills/:id` | Borra la factura; sus pagos se quedan |
| POST   | `/api/households/:householdId/bills/:id/pay` | Apunta el pago como gasto y la pasa al siguiente vencimiento |
| GET    | `/api/households/:householdId/calendar?from=AAAA-MM-DD&to=AAAA-MM-DD` | Todo lo que tiene fecha entre dos días (máximo 62): eventos, cumpleaños, tareas, recurrentes, menú, facturas, revisiones y fin de garantías |
| GET    | `/api/households/:householdId/calendar/events/:id` | Un evento |
| POST   | `/api/households/:householdId/calendar/events` | Crea un evento (`title`, `date`, `time` y `endDate` opcionales, `notes`, `personIds`: de quién es; vacío = de toda la casa) |
| PATCH  | `/api/households/:householdId/calendar/events/:id` | Edita un evento (se envía entero) |
| DELETE | `/api/households/:householdId/calendar/events/:id` | Borra un evento |
| GET    | `/api/households/:householdId/calendar/birthdays` | Cumpleaños |
| POST   | `/api/households/:householdId/calendar/birthdays` | Crea uno (`name`, `month`, `day`; `year` y `address` opcionales) |
| PATCH  | `/api/households/:householdId/calendar/birthdays/:id` | Edita uno (se envía entero) |
| DELETE | `/api/households/:householdId/calendar/birthdays/:id` | Borra uno |
| GET    | `/api/households/:householdId/inventory/items` | Lo que hay en casa |
| POST   | `/api/households/:householdId/inventory/items` | Añade una cosa (`name`, `location`, `quantity`, `unit`, `minimum`) |
| PATCH  | `/api/households/:householdId/inventory/items/:id` | Cambia lo que se envíe (por ejemplo, solo `quantity`) |
| DELETE | `/api/households/:householdId/inventory/items/:id` | Quita una cosa |
| GET    | `/api/households/:householdId/inventory/equipment` | Equipos con sus archivos |
| POST   | `/api/households/:householdId/inventory/equipment` | Crea uno (`name`, `brand`, `model`, `purchaseDate`, `warrantyUntil`, `notes`) |
| PATCH  | `/api/households/:householdId/inventory/equipment/:id` | Edita uno (se envía entero) |
| DELETE | `/api/households/:householdId/inventory/equipment/:id` | Borra el equipo y sus archivos |
| POST   | `/api/households/:householdId/inventory/equipment/:id/files` | Adjunta un archivo: el cuerpo es el PDF o la imagen tal cual (hasta 20 MB) y el nombre va en la cabecera `X-File-Name` |
| GET    | `/api/households/:householdId/inventory/equipment/:id/files/:fileId` | Descarga el archivo |
| DELETE | `/api/households/:householdId/inventory/equipment/:id/files/:fileId` | Quita el archivo |
| GET    | `/api/households/:householdId/maintenance` | Revisiones, de la más próxima a la más lejana |
| POST   | `/api/households/:householdId/maintenance` | Crea una (`name`, `group`, `interval` en meses o `null`, `nextDue`, `notifyDays`, `notes`) |
| PATCH  | `/api/households/:householdId/maintenance/:id` | Edita una (se envía entera) |
| DELETE | `/api/households/:householdId/maintenance/:id` | Borra la revisión y su historial |
| POST   | `/api/households/:householdId/maintenance/:id/done` | La apunta como hecha (`date`, `notes`, `cost` en céntimos) y calcula la próxima fecha |
| GET    | `/api/households/:householdId/maintenance/:id/logs` | Historial de una revisión |
| DELETE | `/api/households/:householdId/maintenance/:id/logs/:logId` | Borra una entrada del historial |
| GET    | `/api/push/config` | Clave pública VAPID para suscribirse a los avisos |
| POST   | `/api/push/subscriptions` | Guarda la suscripción push de este navegador (`PushSubscription.toJSON()`) |
| DELETE | `/api/push/subscriptions` | Quita la suscripción (`{ "endpoint": "…" }`) |
| PATCH  | `/api/users/me` | Cambia tu nombre (`{ "name" }`) |
| PUT    | `/api/users/me/birthday` | Pone tu cumpleaños (`{ "month": 7, "day": 25 }`, sin año): ese día salen globos en tu foto. Sale en `birthday` de `/api/auth/me` y de cada miembro de la casa |
| DELETE | `/api/users/me/birthday` | Quita tu cumpleaños |
| PUT    | `/api/users/me/avatar` | Pone tu foto de perfil (la imagen tal cual en el cuerpo, JPG, PNG o WebP; hasta 2 MB) |
| DELETE | `/api/users/me/avatar` | Quita tu foto de perfil |
| PUT    | `/api/users/me/notifications` | Tipos de aviso que desactivas (`{ "off": ["comentarios", …] }`: `asignadas`, `comentarios`, `tareas`, `calendario`, `facturas`, `mantenimiento`); salen en `notifyOff` de `/api/auth/me` |
| GET    | `/api/users/:id/avatar` | Foto de perfil de alguien con quien compartes casa (`avatarUrl` en el usuario y en los miembros) |
| POST   | `/api/push/test` | Manda un aviso de prueba a todos tus dispositivos |
| GET    | `/api/moderation/recipes/:id` | De qué casa es una receta pública y si esa casa puede publicar (solo moderadores: `MODERATOR_EMAILS`; a los demás, 404) |
| POST   | `/api/moderation/recipes/:id/unpublish` | La pasa a privada de su casa (`{ "reason" }`, se le avisa) |
| POST   | `/api/moderation/recipes/:id/rename` | Le cambia el nombre (`{ "name", "reason" }`; tiene que estar libre) |
| POST   | `/api/moderation/recipes/:id/remove-photo` | Le quita la foto (`{ "reason" }`) |
| POST   | `/api/moderation/recipes/:id/delete` | La borra (`{ "reason" }`) |
| GET    | `/api/moderation/blocked` | Casas que no pueden publicar |
| POST   | `/api/moderation/households/:householdId/block` | Esa casa ya no puede publicar y sus públicas pasan a privadas (`{ "reason" }`) |
| DELETE | `/api/moderation/households/:householdId/block` | Vuelve a poder publicar |
| GET    | `/api/notifications` | Tus últimos avisos de la campanita (`items`) y cuántos hay sin leer (`unread`) |
| POST   | `/api/notifications/:id/read` | Marca un aviso como leído |
| DELETE | `/api/notifications/:id` | Quita un aviso de la campanita |
| DELETE | `/api/notifications/read` | Quita todos los avisos ya leídos (`{ "removed": n }`) |
| POST   | `/api/notifications/read-all` | Marca todos como leídos |
| GET    | `/api/households/:householdId/notes` | Notas de la casa y tus personales: fijadas primero y luego la última cambiada |
| POST   | `/api/households/:householdId/notes` | Crea una nota (`title`, `text`, `pinned`, `personal`) |
| PATCH  | `/api/households/:householdId/notes/:id` | Edita una nota (solo quien la creó puede cambiar `personal`) |
| DELETE | `/api/households/:householdId/notes/:id` | Borra una nota |
| GET    | `/api/households/:householdId/ideas` | Ideas de la casa, de la más reciente a la más antigua |
| POST   | `/api/households/:householdId/ideas` | Propone una idea (`title`, `description`, `category`) |
| PATCH  | `/api/households/:householdId/ideas/:id` | Edita una idea o cambia su `status` a `nueva`, `en_valoracion` o `descartada` |
| DELETE | `/api/households/:householdId/ideas/:id` | Borra una idea (quien la propuso o un administrador) |
| POST   | `/api/households/:householdId/ideas/:id/accept` | Acepta la idea y crea su tarea (`{ "priority": "alta", "personal": false }`; con `personal: true`, a tus tareas personales) |

Cuerpo de una tarea (solo `title` y `priority` son obligatorios al crearla):

```json
{
  "title": "Purgar los radiadores",
  "notes": "Antes de que apriete el frío",
  "status": "por_hacer",
  "priority": "alta",
  "due": "2026-11-15",
  "category": "Casa",
  "assigneeIds": ["<id de un miembro de la casa>", "<id de otro>"]
}
```

- `status`: `por_hacer`, `en_curso` o `hecho`
- `priority`: `alta`, `media` o `baja`
- `due` y `category` admiten `null` para quitarlos
- `assigneeIds`: lista de miembros de la casa; `[]` deja la tarea sin asignar. Al editar, sustituye a la lista anterior
- Las tareas creadas por una recurrente llevan `recurringId`
- Colores de los miembros: `azul`, `verde`, `naranja`, `morado`, `rojo`, `celeste`, `rosa`, `amarillo`, `gris`, `coral`, `fucsia`, `caramelo`, `indigo` o `turquesa`

Cuerpo de una tarea recurrente:

```json
{
  "title": "Sacar la basura",
  "priority": "media",
  "assigneeIds": ["<id de un miembro>"],
  "frequency": "dias_semana",
  "weekdays": [1, 4],
  "startDate": "2026-11-02"
}
```

Las rutas de una sección (tareas y recurrentes, calendario, notas, ideas, compra, recetas y menú, gastos y facturas) responden 404 si la casa la tiene oculta.

Cuerpo de un gasto:

```json
{
  "concept": "Compra del súper",
  "amount": 9050,
  "date": "2026-11-02",
  "paidById": "<id de quien pagó>",
  "participantIds": ["<id>", "<id>"],
  "category": "Supermercado",
  "notes": ""
}
```

- `amount` en céntimos (9050 = 90,50 €); se reparte a partes iguales entre `participantIds`

Cuerpo de una receta:

```json
{
  "name": "Tortilla de patatas",
  "kind": "unico",
  "duration": "medio",
  "minutes": 40,
  "servings": 4,
  "ingredients": [
    { "name": "Patatas", "amount": 1, "unit": "kg" },
    { "name": "Huevos", "amount": 6, "unit": "ud" },
    { "name": "Sal", "text": "al gusto" }
  ],
  "steps": ["Pelar y cortar las patatas", "Freír a fuego lento", "Batir los huevos y cuajar"],
  "notes": ""
}
```

- `kind`: `primero`, `segundo`, `unico` o `postre`; `duration`: `rapido`, `medio` o `largo`
- `unit`: `g`, `kg`, `ml`, `l`, `ud` o `null` (número sin unidad); sin `amount`, `text` es lo que se muestra

Tareas recurrentes:

- `frequency`: `dias`, `semanas` o `meses` (con `interval`, cada cuántos) o `dias_semana` (con `weekdays`, de 1 = lunes a 7 = domingo)
- En `semanas` y `meses`, `startDate` marca el día de la semana o del mes; en `meses`, si el mes no tiene ese día se usa el último
- Cada noche, a las 00:01, se crean las tareas que tocan ese día, con ese día como fecha límite. Si la anterior de la misma plantilla sigue sin hacer, no se crea otra
