# GameVault

Biblioteca personal de videojuegos para la Unidad 3 de Integración de aplicaciones y bases de datos.

- [Aplicación publicada en Vercel](https://gamevault-suzui235.vercel.app/)
- [Estado de la API en Render](https://gamevault-api-4o4n.onrender.com/api/health)

## Desarrollo local

Con Node.js 24 y pnpm, instala las dependencias desde la raíz.

```powershell
pnpm install --frozen-lockfile
```

Inicia la API en una terminal.

```powershell
pnpm --filter gamevault-server dev
```

Inicia el frontend en otra terminal.

```powershell
pnpm --filter gamevault-client dev --strictPort
```

Abre http://localhost:5173 y pulsa **Entrar a GameVault**. Si las consultas a Supabase responden, el menú muestra **Supabase conectado**. Para comprobar Express por separado, abre http://localhost:3000/api/health o cambia el puerto en la URL si configuraste otro.

Los valores locales funcionan sin archivos `.env`. Si cambias `PORT` en `server/.env`, ajusta `VITE_API_URL` en `client/.env` y reinicia Vite. La ruta de salud comprueba el servicio HTTP.

## Crear las tablas en Supabase

1. Abre el proyecto GameVault en el panel de Supabase. Si todavía no existe, créalo.
2. En **SQL Editor**, abre una consulta nueva, pega el contenido completo de la [migración de la biblioteca](supabase/migrations/20261203000000_create_library.sql) y ejecútalo una vez.
3. En **Table Editor**, comprueba que aparecen `platforms` y `games`.

Cada videojuego referencia una plataforma por `games.platform_id`. PostgreSQL impide eliminar una plataforma mientras tenga juegos asociados y solo admite los estados Pendiente, Jugando y Terminado. La migración habilita RLS y concede el CRUD mediante la API de datos únicamente al rol de servicio que utilizará Express.

Configura `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en `server/.env`. La clave secreta de Supabase comienza con `sb_secret_` y se encuentra en **Project Settings → API Keys**. Conserva el valor local de `PORT` si ya está configurado y reinicia Express. La clave pertenece exclusivamente al servidor.

Las rutas `/api/platforms` y `/api/games` admiten `GET` y `POST` en la colección, y `GET`, `PUT` y `DELETE` en un registro identificado por `/:id`. Una colección vacía devuelve `[]`.

Para probar la interfaz, registra una plataforma en **Plataformas** y selecciónala al registrar un videojuego en **Mi biblioteca**. Abre el detalle de cada registro para editarlo o eliminarlo. El panel calcula sus estadísticas con los juegos de Supabase y muestra la actividad reciente de Atlas.

## Preparar MongoDB Atlas

1. En Atlas, crea un clúster para GameVault y un usuario de base de datos con el rol `readWrite` limitado a la base `gamevault`.
2. Agrega a la lista de acceso de red de Atlas la IP pública del equipo que ejecuta Express.
3. En **Connect → Drivers**, copia la cadena de conexión a `MONGODB_URI` en `server/.env`, sustituye el marcador de contraseña y conserva la configuración de Supabase. Si la contraseña contiene caracteres reservados, aplica codificación URL. El nombre de la base se puede ajustar con `MONGODB_DB_NAME`.
4. Desde la raíz ejecuta `pnpm --filter gamevault-server mongo:setup`. Si usas npm desde VS Code, entra a `server` y ejecuta `npm.cmd run mongo:setup`.

El comando comprueba la conexión por TLS y prepara `reviews` y `activity_history` con validación inicial e índices. Si una colección ya existe, se conserva su configuración. El campo `gameId` guarda el identificador de Supabase en formato de texto, por ejemplo `"3"`.

Las rutas `/api/reviews` y `/api/history` admiten listar, crear, consultar, editar y eliminar documentos. Los listados aceptan el filtro `?gameId=3`. Las reseñas requieren un juego existente y una calificación entera de 1 a 5. El historial admite entradas sin juego y puede conservar referencias a juegos eliminados.

`GET /api/games/:id/details` devuelve `game` con su plataforma de Supabase, junto con `reviews` e `history` de Atlas. La ficha identifica el origen de los datos. Desde **Reseñas** e **Historial** puedes registrar, consultar, editar y eliminar los documentos que aparecen en esa ficha.

Al crear, editar, cambiar el estado o eliminar un juego, Express guarda una entrada automática en Atlas después de actualizar Supabase. Las entradas de eliminación conservan el título y el identificador del juego. Si Atlas falla, la API conserva el resultado confirmado de Supabase y devuelve la cabecera `X-GameVault-Activity-Warning: unconfirmed`. La interfaz muestra un aviso para que el usuario pueda revisar el historial antes de repetir la acción.

## Acceso al desplegar

Configura `NODE_ENV=production`, `CLIENT_URL` con el origen HTTPS del frontend y `GAMEVAULT_ACCESS_KEY` con una clave aleatoria de al menos 32 caracteres en el backend. La API exige esa clave para consultar o modificar la biblioteca y deja pública solo la ruta de salud. La pantalla de entrada permite escribir la clave y conservarla durante la sesión de la pestaña. Comparte la clave con quien deba probar el proyecto por un canal privado.

Configura `VITE_API_URL` con la URL HTTPS de Express para compilar el frontend desplegado. Las credenciales de Supabase y Atlas y la clave de acceso se configuran en el backend.

En el despliegue de GameVault, Vercel compila el directorio `client` como aplicación Vite. Render instala desde la raíz con `npx --yes pnpm@11.25.0 --filter gamevault-server... install --frozen-lockfile` e inicia Express con `node server/src/app.js`. En Atlas, la lista de acceso incluye los rangos de salida del servicio de Render.
