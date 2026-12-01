<!--
# Tarjeta QR · Presentación digital (PWA)

Proyecto final, opción **5: "Tarjeta de Presentación Digital e Intercambio QR sin Red"**.

**App desplegada (HTTPS):** https://tarjeta-qr-nine.vercel.app

PWA hecha con **Expo (React Native Web)**. El usuario configura su tarjeta de contacto y la app genera un **código QR dibujado en HTML5 Canvas**. El contenido del QR cambia solo según la conexión (ver abajo). Una vez cargada, la app funciona **sin conexión y sin servidor**, y los datos solo se guardan en el dispositivo (IndexedDB).

## Cómo funciona el QR

La app detecta la conexión (`navigator.onLine` y los eventos `online`/`offline`) y cambia el QR sola, sin que el usuario elija:

| Estado | Qué contiene el QR | Qué ve quien lo escanea |
|---|---|---|
| **Con conexión** | Una URL de esta misma app con los datos en el fragmento: `https://<app>/#v=1&n=...&t=...` | Una página web con la tarjeta completa. El teléfono, el correo y los enlaces se pueden tocar. |
| **Sin conexión** | Los datos como texto plano, una línea por dato | El texto, para copiarlo. Quien escanea no necesita internet. No es una vCard, así que no aparece "Agregar contacto". |

En el texto sin conexión, el sitio web y las redes se escriben sin `https://` (por ejemplo `Web: example.com`). Así la cámara no ofrece abrir una red social en lugar de mostrar el texto.

No hay backend: con conexión, los datos viajan **dentro de la URL**. El fragmento (`#...`) nunca se envía al servidor de hosting, y la página pública ([src/components/CardViewer.tsx](src/components/CardViewer.tsx)) es de solo lectura: no guarda nada en el dispositivo de quien la visita. La lógica está en [src/lib/payload.ts](src/lib/payload.ts).

> La URL del QR usa la dirección desde donde se abrió la app. Para que funcione en el teléfono de otra persona, la app debe estar desplegada (no en `localhost`).

## Funcionalidades

| Requisito del proyecto | Implementación |
|---|---|
| Canvas | [src/lib/canvas.ts](src/lib/canvas.ts): dibuja el QR módulo a módulo y la tarjeta completa (1080×1920): avatar con iniciales, ajuste de texto y sombras, en blanco y negro. La vista previa se actualiza en vivo y la misma función genera el PNG. |
| Generación del QR | [src/lib/qr.ts](src/lib/qr.ts): `qrcode-generator` (MIT) solo calcula la matriz. Va empaquetada en el bundle, sin CDN. El texto se convierte a UTF-8 para que la ñ y los acentos se lean bien. |
| Web Share API | [src/lib/download.ts](src/lib/download.ts): en teléfonos, el botón "Descargar imagen" abre el menú nativo de compartir (`navigator.share`) con el PNG de la tarjeta, comprobando antes con `navigator.canShare`. En computadora, o si el navegador no puede compartir archivos, descarga el PNG con un Blob URL. |
| Funcionamiento autónomo | Service Worker con precaché de todo el App Shell. No usa fuentes externas ni CDNs. |
| UI minimalista | Vista previa en Canvas, modo **Presentar** (QR a pantalla completa) y paleta en blanco y negro. |

## Arquitectura PWA

- **Manifest** ([public/manifest.json](public/manifest.json)): `name`, `short_name`, `theme_color`, `background_color`, `display: "standalone"`, íconos de 192 y 512 px en dos versiones (`any` y `maskable`), y un **shortcut** "Mostrar QR" (`./?modo=presentar`).
- **Service Worker** ([pwa/sw.js](pwa/sw.js)):
  - `install`: precachea el App Shell.
  - `activate`: borra las cachés de versiones anteriores.
  - `fetch`: **Cache First, Network Fallback**.
  - Expo genera los bundles con un hash en el nombre, así que `scripts/build-pwa.mjs` arma la lista real de archivos y la versión de caché después del build, y escribe el resultado en `dist/sw.js`.
- **Persistencia** ([src/lib/db.ts](src/lib/db.ts)): IndexedDB con autoguardado.
- **Íconos** ([scripts/generate-icons.mjs](scripts/generate-icons.mjs)): se generan con Node, sin dependencias. Los `maskable` respetan la zona segura del 80 %.

## Scripts

```bash
npm install
npm run web        # desarrollo (Metro). El SW NO se registra en desarrollo.
npm run build      # expo export -p web + genera dist/sw.js
npm run serve      # sirve dist/ en http://localhost:4173 (localhost cuenta como contexto seguro)
npm run icons      # regenera los íconos
npm run typecheck
```

> Para probar el SW y el modo offline siempre usa `npm run build && npm run serve`, no `npm run web`.

## Despliegue (HTTPS)

**Vercel** (configuración actual, en [vercel.json](vercel.json)): Vercel ejecuta `npm run build` y sirve `dist/`. `sw.js` y `manifest.json` se sirven con `Cache-Control: no-cache`, para que cada versión nueva llegue de inmediato.

El repositorio está conectado a Vercel: **cada `git push` a `main` se despliega automáticamente** en https://tarjeta-qr-nine.vercel.app. Las demás ramas generan despliegues de vista previa. Para desplegar a mano sin hacer push:

```bash
npx vercel deploy --prod
```

**Netlify / Firebase Hosting** (en la raíz del dominio): comando de build `npm run build` y carpeta de salida `dist`.

**GitHub Pages** (en una subruta `/<repo>`):
1. En `app.json` agrega `"experiments": { "baseUrl": "/<nombre-del-repo>" }`.
2. Ejecuta `npm run build` y publica `dist/`, por ejemplo con `npx gh-pages --nojekyll -d dist`. El build ya crea `.nojekyll` para que se sirva la carpeta `_expo/`.

El manifest, el SW y los íconos usan rutas relativas, así que funcionan igual en la raíz o en una subruta.

## Checklist de evaluación

1. **Instalación** (requiere HTTPS; por HTTP con una IP local no se puede instalar):
   - **Android / Chrome de escritorio:** botón "Instalar" propio (evento `beforeinstallprompt`).
   - **Android sin ese evento** (Samsung Internet, Firefox): aviso con instrucciones del menú ⋮.
   - **iPhone / iPad:** Safari no permite un botón propio; un aviso indica Compartir → "Agregar a inicio".
2. **Lighthouse:** las versiones recientes (v12+) ya no tienen la categoría "PWA". La instalabilidad se verifica en DevTools → **Application → Manifest** (sin errores) y **Service Workers** (activo).
3. **Supervivencia offline:** DevTools → Network → **Offline** → recargar. La app carga desde la caché igual que con conexión.
4. **Persistencia sin red:** sin conexión, edita la tarjeta y recarga. Los cambios siguen ahí (DevTools → Application → IndexedDB → `tarjeta-qr-db`).

## ¿Por qué PWA y no app nativa?

| Dimensión | Esta PWA |
|---|---|
| Ejecución | Motor del navegador. No requiere tienda ni compilación nativa. |
| Hardware | Solo usa APIs web estándar (Canvas, Web Share, IndexedDB). No necesita NFC ni biometría. |
| Persistencia | IndexedDB y Cache Storage bastan para una sola tarjeta. |
| Distribución | Una URL: se comparte la app igual que la tarjeta. |
-->
