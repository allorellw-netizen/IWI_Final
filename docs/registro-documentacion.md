# Registro para la documentación (DOCWEB)

Este archivo se va completando en cada fase. Al final lo usaremos para redactar el PDF:
qué elementos tiene la web, de dónde sale cada uno y cómo funciona.

## 1. Decisiones técnicas

| Decisión | Motivo |
|---|---|
| Bootstrap 5.3.9 y jQuery 3.7.1 descargados en `vendor/`, no desde CDN | El ZIP debe funcionar sin internet y sin mover nada. |
| jQuery 3.7.1 (y no la 4.x) | Es la versión de la rama 3, la más documentada y la que se usa en clase; tiene todo lo que necesitamos (`$.getJSON`, eventos, `.animate()`). |
| Se usa `bootstrap.bundle.min.js` | Incluye Popper, necesario para algunos componentes de Bootstrap (menús desplegables). Bootstrap 5 no necesita jQuery: los dos conviven sin conflicto. |
| Nuestro CSS se carga después del de Bootstrap | Por la cascada de CSS: a igual especificidad, gana la regla que se declara después. |
| Scripts al final del `<body>` | El HTML ya está construido cuando se ejecutan y no bloquean el pintado de la página. |
| Archivo `.nojekyll` en la raíz | Indica a GitHub Pages que publique los archivos tal cual, sin procesarlos con Jekyll. |
| Copia `.js` de cada JSON | Ver apartado 2. |

## 2. Carga de datos: GitHub Pages frente a abrir el ZIP (file://)

- **Problema:** al abrir un HTML con doble clic, su dirección empieza por `file://` y su origen es `null`.
  Los navegadores bloquean las peticiones AJAX (`$.getJSON`) a otros archivos locales por seguridad
  (Chrome siempre; Firefox desde la versión 68). En GitHub Pages no pasa porque la web se sirve por `https://`.
- **Solución:** la web intenta primero `$.getJSON('data/coches.json')`. Si falla, usa `data/coches.js`,
  que contiene los mismos datos asignados a una variable global y se carga con una etiqueta `<script>`
  (las etiquetas `<script>` sí se pueden cargar desde `file://`).
- **Fuente:** MDN, "Reason: CORS request not HTTP":
  https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS/Errors/CORSRequestNotHTTP

## 3. Elementos de la web

| Elemento | Página | Origen | Funcionamiento esperado |
|---|---|---|---|
| (se completa en cada fase) | | | |

## 4. Recursos de terceros y licencias

| Recurso | Origen | Licencia |
|---|---|---|
| Bootstrap 5.3.9 | https://getbootstrap.com/ (descargado del registro npm) | MIT |
| jQuery 3.7.1 | https://jquery.com/ (descargado del registro npm) | MIT |

## 5. Imágenes

| Archivo | Autor | Banco | URL original |
|---|---|---|---|
| (se completa en la fase 2) | | | |

## 6. Herramientas utilizadas

- Editor: Visual Studio Code.
- Control de versiones: Git y GitHub; publicación con GitHub Pages.
- Asistente de IA (Claude) para planificar, proponer código y revisar; todo el código se ha revisado y entendido antes de incluirlo.
