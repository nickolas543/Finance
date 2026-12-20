# Finance

App de finanzas para la casa: gastos, ingresos, deudas y pagos del mes, con porcentajes por categoría y un reporte de una hoja para imprimir. Funciona en celular y PC, se instala como app (PWA) y sigue funcionando sin internet.

Lo que la separa de una hoja de Excel: se registra escribiendo o dictando una frase como **"gasté 50 soles en comida"**, y la app pone el monto, la categoría y la fecha.

## Qué hace

- **Caja rápida** (texto o micrófono). Un intérprete local entiende montos, números en palabras, fechas ("ayer", "el lunes", "12/11") y categorías. Si no está seguro y hay nube, pregunta a Claude Haiku.
- **Inicio**: lo que entró, lo que salió, lo que queda, el mayor gasto y los pagos que se acercan.
- **Cuánto puedo gastar**: lo que tienes menos los pagos y deudas que faltan este mes y lo separado para metas, y cuánto toca por día.
- **Movimientos**: buscar, filtrar, editar y una papelera de 30 días.
- **Estadísticas**: torta por categoría con porcentajes que suman 100, comparación con el período anterior y barras de 6 meses.
- **Cuentas**: saldo de efectivo, banco, Yape y tarjeta de crédito, pases entre ellas y corrección en un toque. "50 en comida con Yape" baja el saldo de Yape.
- **Metas de ahorro**: cuánto separar al mes para llegar a tiempo; lo separado sigue en tus cuentas, pero no cuenta en "Puedes gastar".
- **Presupuesto**: límite mensual por categoría, con lo que queda y avisos al 80 % y al pasarse.
- **Deudas**: lo que debes y lo que te deben, con abonos y avance.
- **Pagos fijos**: pensiones, universidad, celulares y servicios, con calendario, repetición mensual y avisos.
- **Reporte A4**: balance, indicadores, cuentas, presupuesto, metas, deudas y pagos en una sola hoja, para imprimir o guardar en PDF.
- **Presentación del logo** al abrir (unos 3 segundos, se salta con un toque y se apaga en Ajustes).
- **PIN de 4 dígitos** que se crea una vez y acompaña a la cuenta (solo se guarda su huella), y datos guardados en el equipo (IndexedDB).
- **Cuentas**: confirmación y recuperación por código, prueba de 30 días, códigos de activación, descarga de datos y eliminación de la cuenta.
- **Nube opcional** (Supabase): respaldo y la misma información en varios equipos de la familia, entrando con correo y contraseña.

## Desarrollo

```powershell
npm install
npm run dev          # http://localhost:5173
npm test             # pruebas unitarias (Vitest)
npm run test:e2e     # pruebas de punta a punta (Playwright)
npm run build        # versión de producción en dist/
```

Sin archivo `.env.local` la app funciona solo en el equipo: todo menos la nube, la IA y los avisos.

## Activar la nube (opcional)

Necesitas una cuenta de [Supabase](https://supabase.com) y la [CLI de Supabase](https://supabase.com/docs/guides/cli).

1. Crea un proyecto en Supabase y enlázalo: `supabase link --project-ref <ref>`.
2. Sube el esquema: `supabase db push --remote` (corre las migraciones de `supabase/migrations/`).
3. Enciende los correos (confirmar cuenta y recuperar contraseña): `npm run correo:activar`. Usa el Gmail de `supabase/config.toml` y pide su contraseña de aplicación.
4. Copia `.env.example` como `.env.local` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (*Project Settings → API*).

### Respaldo con IA (Claude Haiku)

Solo se envía la frase y los nombres de las categorías, nunca el historial.

```powershell
supabase secrets set ANTHROPIC_API_KEY=<tu clave de la Consola de Claude>
supabase functions deploy parse-entry
```

### Avisos de pagos

1. Genera las claves: `npx web-push generate-vapid-keys`.
2. Pon la pública en `.env.local` como `VITE_VAPID_PUBLIC_KEY`.
3. Guarda los secretos y despliega:
   ```powershell
   supabase secrets set VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:<tu correo> CRON_SECRET=<texto largo al azar>
   supabase functions deploy send-reminders
   ```
4. En el editor SQL de Supabase guarda en Vault la URL del proyecto y el mismo `CRON_SECRET` (las instrucciones están al inicio de `supabase/migrations/0002_cron.sql`). Luego corre ese archivo. Los avisos salen todos los días a las 8:00 a. m. de Lima.
5. En la app, en **Ajustes → Avisos de pagos**, toca *Activar avisos en este equipo* en cada celular o PC. En iPhone, primero hay que agregar la app a la pantalla de inicio.

## Instaladores

```powershell
npm run android:build   # release/Finance-<versión>.apk, firmado
npm run desktop:build   # instalador de Windows
```

Para vender, cobrar y respaldar: [docs/guia-de-venta.md](docs/guia-de-venta.md).

## Publicar (Netlify)

`netlify.toml` ya trae el build y la regla para rutas. En Netlify, importa el repositorio y añade las mismas variables `VITE_…` de `.env.local` en *Site configuration → Environment variables*.

Para instalarla: en Android con Chrome, menú ⋮ → *Instalar app*. En iPhone con Safari, Compartir → *Agregar a inicio*. En PC con Chrome o Edge, el ícono de instalar en la barra de direcciones.

## Estructura

```
src/domain     reglas puras: dinero, fechas, estadísticas, deudas, pagos, intérprete
src/data       base local (Dexie), repositorio, sincronización, Supabase
src/ui         pantallas y componentes (React)
src/push       suscripción a avisos
supabase/      esquema SQL, cron y funciones (parse-entry, send-reminders)
e2e/           pruebas con Playwright
docs/          diseño y plan
```
