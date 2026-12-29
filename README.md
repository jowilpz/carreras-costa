# Carreras en la costa

Carreras arcade en 3D para el móvil, en el navegador. Hecho con Three.js, TypeScript y Vite.

## Jugar y programar

Hace falta [Node.js](https://nodejs.org) 22 o posterior.

```
npm install
npm run dev      # abre el juego en este ordenador
npm run movil    # además, muestra una dirección para abrirlo en un móvil de la misma wifi
npm run build    # crea la versión para publicar en dist/
npm run preview  # prueba esa versión, con el modo sin conexión
```

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube el proyecto a la rama `main`. Lo más fácil es
   [GitHub Desktop](https://desktop.github.com): *Add local repository* → *Create a repository* → *Publish repository*.
   Con una cuenta gratuita, el repositorio tiene que ser público.
2. En la web del repositorio: **Settings → Pages → Source: GitHub Actions**.
3. En **Actions → Publicar**, pulsa *Run workflow* (la primera vez pudo fallar porque Pages aún no estaba activado).

A los pocos minutos el juego está en `https://TU-USUARIO.github.io/TU-REPOSITORIO/`.
Desde entonces, cada cambio que subas a `main` se publica solo.

## Instalar en el móvil

- **Android (Chrome):** menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** Compartir → *Añadir a pantalla de inicio*.

Tras abrirlo una vez con conexión, funciona también sin ella.

## Cambiar cosas

| Qué | Dónde |
|---|---|
| Velocidad, aceleración, manejo y peso de los coches | `src/config/cars.ts` |
| Rivales y vueltas | `src/config/race.ts` |
| Calidades y efectos gráficos | `src/config/settings.ts` |
| Sonido de los motores | `src/audio/engine.ts` |
| Un coche propio en GLB | Cópialo en `public/models/` y pon su ruta en `model`, en `src/config/cars.ts` |

Las licencias de todo lo que se usa están en [CREDITS.md](CREDITS.md).
