# Agenda sacramental HD2

App para planificar la reunión sacramental. Se instala en el móvil como una app más (icono propio, pantalla completa) y guarda los datos en una hoja de Google.

- **Este repositorio solo tiene el código.** No contiene nombres ni datos del barrio: esos están en la hoja de Google y solo los ve quien tenga la hoja compartida como editor.
- `index.html`, `sw.js`, `manifest.webmanifest`, iconos y `config.js`: la app instalable (se publica con GitHub Pages).
- `apps-script/`: el código que va en la hoja de Google (Extensiones → Apps Script).

## Instalación (una vez)

### 1. Crear el ID de inicio de sesión en Google Cloud
1. Entra en https://console.cloud.google.com/ con tu cuenta de Google y crea un proyecto nuevo (por ejemplo "Agenda HD2").
2. Menú → **APIs y servicios → Pantalla de consentimiento de OAuth** (o **Google Auth Platform**) → **Empezar**:
   - Nombre de la app: `Agenda sacramental HD2`. Correo de asistencia: el tuyo.
   - Público: **Externo**. Datos de contacto: tu correo. Acepta y **Crear**.
3. En **Público**, pulsa **Publicar app** (pasar a "En producción"). Solo pide nombre y correo, así que Google no exige verificación.
4. En **Clientes → Crear cliente**:
   - Tipo: **Aplicación web**. Nombre: `Agenda HD2`.
   - **Orígenes de JavaScript autorizados:** `https://depowin.github.io`
   - **Crear** y copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).

### 2. Actualizar el código de la hoja
1. Abre la hoja → **Extensiones → Apps Script**.
2. Sustituye `Código.gs` por `apps-script/Code.gs` e `Importar` por `apps-script/Importar.gs`. Si quieres seguir usando también la versión de Apps Script, sustituye `Index` por `apps-script/Index.html`.
3. En `Code.gs`, cambia `PEGA_AQUI_TU_ID_DE_CLIENTE.apps.googleusercontent.com` por tu ID de cliente. Guarda.
4. **Implementar → Nueva implementación → Aplicación web**:
   - **Ejecutar como: Yo**
   - **Quién tiene acceso: Cualquier usuario**
   - Copia la URL (termina en `/exec`).

   Ejecuta una vez la función `autorizar` (▶ Ejecutar) y acepta los permisos.

   Es seguro: el script solo responde a quien entra con una cuenta de Google que tenga la hoja compartida como editor.

### 3. Conectar la app
En `config.js` pon la URL `/exec` y el ID de cliente. (O pásaselos a Claude y lo hace él.)

### 4. Publicar con GitHub Pages
Repositorio → **Settings → Pages** → *Deploy from a branch* → rama `main`, carpeta `/ (root)` → **Save**.
La app queda en `https://depowin.github.io/agenda-hd2/`.
En el plan gratuito de GitHub, Pages necesita que el repositorio sea público (**Settings → General → Change visibility**). No hay datos en él.

### 5. Instalar en el móvil
Abre `https://depowin.github.io/agenda-hd2/` en Chrome → menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio"). En iPhone: Safari → Compartir → **Añadir a pantalla de inicio**.

## Quién puede entrar
Quien tenga la hoja compartida como **Editor**. Para dar acceso a alguien, comparte la hoja con su cuenta de Google. Para quitarlo, deja de compartirla (tarda hasta 10 minutos en aplicarse).

## Sincronización
Lo que escribes se guarda al momento en el móvil y se envía a la hoja a los 2–3 segundos. El botón de arriba muestra ✓ (sincronizado), ⟳ n (cambios por enviar), ⚠️ (sin conexión: se envía al volver) o 🔑 (hay que volver a entrar con Google).
