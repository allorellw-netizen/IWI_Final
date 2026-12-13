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
| Una sola fuente variable en `fonts/` (Plus Jakarta Sans) para títulos y texto | Un solo archivo con todos los grosores; funciona sin internet y se ve igual en cualquier dispositivo. Los titulares usan los grosores 700 y 800. |
| Un único esquema de color, claro, en todos los dispositivos | `<meta name="color-scheme" content="only light">` y `color-scheme: only light` en el CSS: aunque el móvil o el ordenador estén en modo oscuro, la web se ve igual (y Chrome en Android no la oscurece automáticamente). Bootstrap queda fijado en claro con `data-bs-theme="light"`. |
| Animación de entrada de la portada con `@keyframes` y `animation-fill-mode: both` | Es solo CSS: no depende de que cargue el JavaScript, y si el usuario pide menos movimiento aparece todo directamente. |
| Foto de portada con `<picture>`, `srcset` y `sizes` | El navegador descarga el tamaño adecuado (1024, 1600 o 2400 px) y en móvil un recorte vertical. En WebP. Es la imagen principal, así que no lleva `loading="lazy"` y tiene `fetchpriority="high"`. |
| Variables CSS en `:root` | Toda la paleta, la escala tipográfica y los espacios se definen una vez. También sobrescribimos las variables de Bootstrap (`--bs-body-bg`, etc.). |
| Tamaños con `clamp()` | Los títulos crecen con la pantalla entre un mínimo y un máximo, sin necesidad de muchas media queries. |
| Menú propio con jQuery en vez del `navbar` de Bootstrap | Un único `<nav>`: en móvil es un panel a pantalla completa y en escritorio (≥ 992 px) una fila. Así el diseño no parece una plantilla y practicamos jQuery (clases, atributos ARIA, eventos de teclado). |
| Fondo de la cabecera en `::before`, opaco (diciembre de 2026) | Al principio era blanco al 90 % con desenfoque (`backdrop-filter`), y el fondo iba en `::before` porque un `backdrop-filter` en la propia cabecera la convertiría en el contenedor de los elementos `position: fixed` de su interior (el menú móvil quedaría encerrado en 76 px). En diciembre de 2026 pasó a ser blanco opaco: al hacer scroll se transparentaba lo que pasaba por debajo. Sin transparencia el desenfoque no hace nada, así que se quitó, con su `@supports`. El fondo sigue en `::before` por dos motivos: el paso de transparente a blanco al bajar desde la portada es un fundido de `opacity`, que el navegador anima sin volver a pintar, y en el móvil el fondo tiene que quedar entre los hijos de la cabecera, por encima del panel del menú y por debajo del logo y de la X (ver la fila siguiente). El fondo de la propia cabecera iría siempre detrás de todos sus hijos. |
| Barra de la cabecera opaca con el menú móvil abierto (diciembre de 2026) | Con el menú abierto, la barra del logo y la X era transparente sobre el panel: si el menú no cabe en la pantalla (por ejemplo, a 360 × 640) y se desliza, los enlaces pasaban por debajo del logo y se veían los dos cruzados. Ahora, con el menú abierto, el fondo de la cabecera es tinta y opaco, como el panel. Por debajo de 992 px las capas de la cabecera son, de abajo arriba: el panel del menú (`z-index: 0`), el fondo de la barra (`1`) y el logo y la X (`2`), así que los enlaces se esconden por debajo de la barra al deslizarlos. En escritorio el fondo sigue en `-1`, porque el menú está en línea y sin `z-index` y quedaría tapado. El color cambia con una transición, como la opacidad. |
| Scroll con `requestAnimationFrame` | El evento `scroll` se dispara decenas de veces por segundo; así actualizamos la cabecera como mucho una vez por fotograma. |
| `prefers-reduced-motion` | Si el sistema del usuario pide menos movimiento, las transiciones se anulan. |
| Un único archivo `js/datos.js` para cargar los datos | Todas las páginas cargan coches y noticias igual. Devuelve una promesa de jQuery (`$.Deferred`), y cada página usa `.done()` cuando los datos han llegado. Guarda lo ya cargado para no pedir dos veces el mismo archivo. |
| Las tarjetas se construyen con `$('<etiqueta>')` y `.text()` | Ningún texto de los datos se interpreta como HTML (evita inyectar código por error). La misma función `crearTarjetaCoche` sirve para el inicio y el catálogo. |
| `width` y `height` de las imágenes con `.attr()` | Si se ponen dentro del objeto de `$('<img>', {…})`, jQuery llama a sus métodos `.width()` y `.height()` y escribe un estilo en línea que deforma la foto. Lo detectamos en las pruebas de la fase 2. |
| Cada foto en dos tamaños (800 y 1600 px de ancho), recorte 3:2, WebP calidad 76 | Con `srcset` y `sizes` el móvil descarga la de 800 y una pantalla grande o retina la de 1600. En el JSON se guarda solo la ruta base (`img/coches/porsche-911-gt3/1`) y el código añade `-800.webp` o `-1600.webp`. |
| `loading="lazy"` y `decoding="async"` en las fotos de las tarjetas | Las fotos que están fuera de la pantalla no se descargan hasta que el usuario se acerca a ellas. |
| Números con el formato de la RAE | Sin separador hasta cuatro cifras (`6400 km`) y, desde cinco, grupos de tres con un espacio fino que no se parte (`244 900 €`). Decimales con coma (`3,4 s`). Lo hace la función `formatearNumero`. |
| Fechas guardadas en formato ISO (`2026-11-28`) | Es el formato estándar y se puede ordenar como texto. `formatearFecha` lo muestra como "28 de noviembre de 2026". |
| Animaciones al hacer scroll con `IntersectionObserver` (fase 3) | El navegador avisa cuando un elemento entra en la pantalla; es más eficiente que escuchar el evento `scroll` y calcular posiciones. Cada elemento se anima una sola vez y después se deja de observar. |
| Las animaciones solo usan `opacity` y `transform` | El navegador las resuelve en la tarjeta gráfica sin recalcular la página, así que van fluidas incluso en móviles. |
| Clase `js` en `<html>`, puesta con una línea de JavaScript en el `<head>` | El CSS solo oculta los elementos animados si existe esa clase. Si el JavaScript fallara, todo el contenido se vería igualmente. Va en el `<head>` para aplicarse antes de pintar la página y evitar un parpadeo. |
| `NoctuaAnimaciones` es global y está fuera de `$(function)` | Las tarjetas creadas desde el JSON llegan después de cargar la página; el JS de cada página llama a `NoctuaAnimaciones.observar()` con los elementos nuevos. |
| `data-animar` va en la columna de la rejilla, no en la tarjeta | La tarjeta ya tiene su propio `transform` al pasar el ratón; si la animación de entrada estuviera en el mismo elemento, las dos transiciones se pisarían. |
| Retardo escalonado calculado en el momento (`--retardo`) | Los elementos que entran a la vez en la pantalla aparecen uno detrás de otro (90 ms entre cada uno, con un máximo). Sirve para cualquier rejilla, tenga las columnas que tenga. |
| Coches destacados en rejilla de 2 × 2 (no 4 en fila) | Con 4 en fila, a 1440 px cada dato de la tarjeta medía 69 px y "0-100 km/h" se partía en dos líneas. Lo medimos en las pruebas: con 2 columnas cada dato tiene 179 px. |
| `$.grep` para filtrar los destacados y `ordenarPorFecha` para las noticias | `$.grep` es el filtro de arrays de jQuery. `ordenarPorFecha` (en `js/datos.js`) devuelve una copia ordenada con `slice()` y `sort()`, sin modificar los datos originales; también la usan Novedades y la página de cada noticia. |
| `aria-busy` en los contenedores que se rellenan con datos | Indica a los lectores de pantalla que el contenido se está cargando. Mientras está vacío, el contenedor reserva 24rem de alto para que la página no dé un salto cuando llegan las tarjetas. |
| El punto entre categoría y fecha de una noticia se pone con CSS (`::after`) | En las tarjetas compactas la categoría va en su propia línea y sin punto; así solo cambia el CSS. |
| Catálogo: las tarjetas se crean una sola vez (fase 4) | Al filtrar no se crean ni se borran tarjetas: se ocultan con el atributo `hidden` y se reordenan con `appendTo` (que mueve el elemento). Así no se vuelven a descargar las fotos y no hay parpadeos. |
| Filtros que actúan al momento, sin botón de "Buscar" | Eventos de jQuery: `input` en el buscador y en los deslizadores (salta con cada letra o mientras se arrastra) y `change` en las casillas y en el desplegable de orden. |
| Delegación de eventos (`$formulario.on('change', '[name="marca"]…', …)`) | Las casillas de marca y tipo se crean con jQuery después de cargar la página; un único manejador en el formulario sirve para todas, también las nuevas. |
| Opciones de marca y tipo generadas desde el JSON | Si se añade un coche de otra marca a `coches.json`, aparece solo en los filtros. Los límites de los deslizadores también salen de los datos (precio redondeado a decenas de miles y potencia a decenas). |
| Búsqueda sin tildes ni mayúsculas | `normalize('NFD')` separa las letras de sus tildes y una expresión regular las borra. Cada palabra se compara también con el texto sin espacios, para que "rs6" encuentre el "RS 6". |
| Filtros guardados en la dirección (`catalogo.html?marca=Porsche&orden=precio-asc`) | Con `URLSearchParams` y `history.replaceState`: la dirección cambia sin recargar ni llenar el historial. Se puede recargar o compartir el enlace, y la fila de marcas del inicio abre el catálogo ya filtrado. |
| Los valores de la dirección se comprueban antes de usarlos | Las casillas se marcan comparando con `.filter()`, sin meter el texto de la URL en un selector. Los deslizadores solo aceptan números: con `?precio=abc` el navegador ponía el deslizador en su punto medio y ocultaba coches. Lo detectó la prueba automática. |
| Panel de filtros con el offcanvas responsive de Bootstrap (`offcanvas-lg`) | Por debajo de 992 px es un panel lateral; desde 992 px, una columna normal. Bootstrap gestiona la apertura, el cierre con Escape, el foco y el fondo oscuro. Es el uso de un framework que pide el enunciado. |
| Columna de filtros `position: sticky` en escritorio | Acompaña al usuario mientras baja por los resultados. Si no cabe en la pantalla, tiene su propio scroll. |
| Pastillas: la casilla real sigue en la página, invisible y encima del texto | Se pueden marcar con ratón, dedo o teclado (Tab y barra espaciadora). La marcada se pinta en tinta y lleva una marca ✓, para no depender solo del color. |
| Deslizadores con `accent-color` en naranja oscuro (`#B85407`) | Colorea el control nativo en todos los navegadores actuales. El naranja original no llega al contraste mínimo de 3:1 para controles sobre el fondo claro. |
| Consulta de contenedor (`@container`) en la tarjeta de coche | Cuando la tarjeta mide menos de 300 px (3 columnas a 1440 px o 2 junto a los filtros a 1024 px), reduce un poco el relleno y la letra de las etiquetas. Depende del ancho de la tarjeta, no de la pantalla, así que sirve en cualquier rejilla. Medido: sin ella, "0-100 km/h" se partía en dos líneas. |
| `catalogo.html` se generó a partir de `index.html` | La cabecera, el menú y el pie se copiaron con un script, así que son idénticos. En el catálogo, la cabecera lleva `data-siempre-solida` porque no hay foto de portada. |
| Una sola página `coche.html` para todos los coches (fase 5) | Lee el `id` de la dirección con `URLSearchParams`, busca el coche en el JSON con `$.grep` y rellena la página. Para añadir un coche basta con añadirlo al JSON. El título de la pestaña y la descripción para buscadores también cambian con cada coche. |
| Si el `id` no existe (o no hay `id`), se va a `404.html` con `location.replace` | `replace` sustituye la dirección en el historial: al pulsar "Atrás" en la 404 no se vuelve a la ficha rota. La 404 se adelantó de la fase 8 porque la ficha la necesita; GitHub Pages también la muestra sola para cualquier dirección que no exista. |
| Galería con flechas, contador, miniaturas y teclado | Al pulsar una miniatura o una flecha, o con las flechas del teclado, cambia la foto grande y se actualizan el contador ("2 / 4") y el crédito de la foto. Hasta diciembre de 2026 había también un selector de color; se quitó (ver "Sin selector de color", más abajo). |
| Cambio de foto con un fundido de jQuery (`fadeTo`) | Baja la opacidad, cambia `src`, `srcset` y `alt`, y la vuelve a subir cuando la foto nueva ha cargado (evento `load`). Si ya estaba en la caché, sube enseguida. Solo anima la opacidad. |
| La foto grande de la ficha no lleva carga diferida | Es lo primero que se ve, así que lleva `loading="eager"` y `fetchpriority="high"`; las miniaturas y las fotos de la historia sí llevan `loading="lazy"`. |
| Contadores con `.animate()` de jQuery sobre un objeto normal | `.animate()` no solo anima estilos: anima la propiedad `valor` de `{ valor: 0 }` y, en cada paso (`step`), se escribe el número redondeado con el formato de la RAE. Empiezan cuando la sección entra en la pantalla (`IntersectionObserver`) y solo una vez. |
| `$.fx.off = true` si el usuario pide menos movimiento | Las animaciones de jQuery no dependen del CSS, así que el media query no las frena. Con `$.fx.off`, jQuery pone directamente el estado final (los contadores muestran su valor y las fotos cambian sin fundido). Está en `js/main.js`, para toda la web. |
| Validación propia en `js/formularios.js` (`NoctuaFormularios`), reutilizable | Las reglas salen de los atributos HTML (`required`, `type="email"`, `minlength`, `min`/`max` en fechas y `data-validar="telefono"`). El formulario lleva `novalidate`: los mensajes del navegador cambian de idioma y de aspecto en cada navegador, y así son nuestros e iguales en todos. La usa también el formulario de contacto (fase 8). |
| Cuándo se muestran los errores | Al salir de un campo, solo si ya tiene algo escrito o si ya se intentó enviar (no se llena de errores un formulario recién empezado). Mientras se corrige, el error desaparece en cuanto el dato es válido. Al enviar con errores, un resumen arriba ("Revisa los 6 campos marcados") y el foco va al primer campo mal. |
| Errores accesibles | Cada campo con error lleva `aria-invalid="true"` y `aria-describedby` apuntando a su mensaje, así que el lector de pantalla lo lee al llegar. El resumen tiene `role="alert"`. El error va en naranja oscuro (4,9:1 sobre la caja blanca del formulario) y siempre con texto: no se usa `.is-invalid` de Bootstrap porque añade iconos rojos que no son de la paleta. |
| Reglas del alquiler | Recogida de mañana a 90 días vista (`min` y `max` calculados con la fecha local: `toISOString()` usa la hora UTC y cerca de medianoche daría otro día). Al cambiar la recogida, jQuery cambia el `min` y el `max` de la devolución (del día siguiente a 30 días después), así que la validación general de fechas de `formularios.js` ya rechaza una devolución anterior a la recogida o un alquiler de más de 30 días, sin regla aparte; si la devolución ya tenía fecha, se vuelve a comprobar. |
| El formulario no se envía a ningún servidor | Es un proyecto académico sin servidor: al enviarlo, se sustituye por un resumen de la solicitud ("¡Gracias, Lucía! … el sábado 12 de diciembre de 2026, por la mañana") y se avisa de que los datos no se guardan. El foco va al mensaje para que el lector de pantalla lo lea. |
| "Comparar con otro" enlaza a `comparador.html?coches=<id>` | Así el comparador (fase 6) abre con este coche ya elegido. |
| Comparador: siete datos definidos en una lista (fase 6) | Cada dato de `js/comparador.js` dice su nombre, su unidad, sus decimales, cómo se saca del coche y si gana la cifra más baja (0-100 km/h, peso, kilos por CV y precio). Las filas se crean recorriendo esa lista con `$.each`: añadir un dato es añadir una línea. |
| Las barras miden cada valor frente al máximo de todo el catálogo | Si se midieran solo frente al otro coche, la barra más larga siempre llenaría la columna y no diría nada. Frente al máximo del catálogo (calculado con `$.map` y `Math.max`), una barra significa lo mismo en cualquier pareja. |
| Barras animadas con `transform: scaleX()` y una variable CSS | jQuery pone la proporción (de 0 a 1) en `--proporcion` con `.css()`, y el CSS anima el cambio con una transición. Solo se anima `transform`, sin tocar el ancho, así que no se recoloca nada. La barra del primer coche crece hacia la izquierda y la del segundo hacia la derecha, desde el centro. Arrancan en 0 y crecen cuando la fila entra en la pantalla. |
| El ganador se decide con los valores redondeados | Si en pantalla los dos dicen "2,9 s", es un empate, aunque en los datos uno sea 2,94 y el otro 2,86. Los empates se muestran ("Empate") y no cuentan para el resumen. |
| El mejor de cada dato no se indica solo con el color | Va en naranja oscuro y con una marca ✓. Para el lector de pantalla, cada valor lleva oculto (`visually-hidden`) el nombre del coche y "(mejor)": lee "Porsche 911 GT3: 510 CV (mejor)". |
| El que gana en más datos se marca con un marco verde en su foto | Al principio era una frase grande ("El McLaren 720S es mejor en 4 de los 7 datos."); se cambió por un marco de 4 px en la foto del ganador, más visual y sin texto que leer. Primero se probó en naranja, pero sobre un coche naranja (como el McLaren 720S) apenas se distinguía de la carrocería y se confundía con el naranja de "mejor en este dato". Por eso es verde (`--verde: #1E9E57`, contraste de 3,2:1 sobre el fondo, el mínimo para elementos gráficos): naranja significa "mejor en este dato" y verde, "gana en total". Con empate, ninguna foto lo lleva. El marco es una capa `::after` encima de la foto, así que no cambia su tamaño. La frase sigue en la página, oculta (`visually-hidden`) y con `aria-live`, para que el lector de pantalla la anuncie al cambiar de coche: un marco de color no se puede leer. La entradilla de la página explica qué significa el marco. |
| Un coche no se puede comparar consigo mismo | En cada desplegable se desactiva el coche elegido en el otro. El botón ⇄ intercambia los dos; antes reactiva todas las opciones, porque jQuery no devuelve el valor de una opción desactivada (`.val()` daba `null` y la página fallaba). Lo detectó la prueba automática. |
| Pareja guardada en la dirección (`comparador.html?coches=id1,id2`) | Como en el catálogo, con `history.replaceState`. Si llega un solo coche (desde la ficha), se le propone como rival el más parecido; si no llega ninguno o no existen, el primer destacado y su rival. |
| `cochesParecidos` pasa a `js/datos.js` | La usaban la ficha ("También te puede gustar") y ahora el comparador (rival propuesto). Está en un solo sitio para que las dos páginas den el mismo resultado: primero los del mismo tipo y después los de precio más parecido. |
| Espacio que no se parte entre la cifra y la unidad | Se usa el espacio de no separación (carácter U+00A0, el `&nbsp;` de HTML): en móvil, "kg/CV" nunca se queda sola al principio de la línea siguiente. |
| Ampliación del catálogo a 20 coches | Se añadieron 10 coches a `coches.json`: Aston Martin DB12, Bentley Continental GT Speed, BMW M4 Competition, Porsche Cayenne Turbo GT, Mercedes-AMG G 63, Lamborghini Huracán EVO, McLaren Artura, Audi RS e-tron GT, Ferrari Roma y Maserati MC20. Se eligieron para variar el catálogo: un tipo nuevo (Gran turismo), cuatro marcas nuevas, más SUV y un precio de entrada más bajo. No se tocó ni una línea de JavaScript: catálogo, filtros, fichas, comparador y contador se adaptaron solos. Solo se añadieron a mano las cuatro marcas nuevas en la fila de marcas del inicio. |
| Fotos descargadas ya recortadas y en WebP | La dirección de cada foto de Unsplash admite parámetros (`w`, `h`, `fit=crop`, `fm=webp`, `q`), así que cada una se descargó directamente en los dos tamaños de la web (1600 × 1066 y 800 × 533) y en WebP, con una calidad que deja cada coche en unos 700 KB, como los demás. Antes se revisaron a simple vista todas las candidatas de cada búsqueda, porque muchas eran de otros modelos. |
| Novedades: filtro por categoría con botones de opción (fase 7) | Una noticia tiene una sola categoría, así que se elige una (o "Todas") con botones de opción con forma de pastilla, los mismos del catálogo. Las categorías salen de `noticias.json` y se ordenan alfabéticamente. Con teclado, las flechas pasan de una a otra. |
| En Novedades, las tarjetas se vuelven a crear al filtrar | A diferencia del catálogo (20 tarjetas que se ocultan y se muestran), aquí son 8 y la más reciente de la categoría elegida debe salir grande, así que es más sencillo vaciar la rejilla y crearla de nuevo. Las fotos ya descargadas salen de la caché. Al filtrar entran con la animación corta `.entrando`; al cargar, aparecen al hacer scroll. |
| Noticia más reciente en horizontal | Desde 992 px, la tarjeta grande pone la foto (58 % del ancho) a la izquierda y el texto a la derecha (`.tarjeta-noticia--horizontal`), para que no ocupe toda la pantalla. En móvil y tablet es vertical, como las demás. |
| Categoría guardada en la dirección (`novedades.html?categoria=Eventos`) | Como en el catálogo y el comparador, con `history.replaceState`. El valor de la URL se compara con `.filter()`: si no es una categoría que exista, se muestran todas. |
| Una sola página `noticia.html` para todas las noticias | Igual que la ficha de coche: lee el `id` de la dirección y rellena título, categoría, autor, fecha (`<time datetime>`), foto, texto y título de la pestaña. Sin `id` o con un `id` que no existe, va a la 404 con `location.replace`. |
| Columna de lectura estrecha | El texto de la noticia va en una columna de 46rem (unos 70 caracteres por línea), la medida más cómoda para leer párrafos largos; la foto ocupa todo el ancho y en escritorio es más apaisada (2:1). |
| Noticia anterior y siguiente | Las noticias se ordenan por fecha con `ordenarPorFecha` y se busca la posición de la actual: la anterior es la publicada justo antes y la siguiente, la de después. La más antigua no tiene anterior y la más reciente no tiene siguiente. |
| El coche de la noticia | Si la noticia tiene `cocheRelacionado`, se cargan también los coches y se muestra su tarjeta con `crearTarjetaCoche`, que enlaza a la ficha. Si no, la sección se queda oculta (`hidden`). |
| Las páginas nuevas se generan a partir de `index.html` | Un script copia la cabecera, el menú y el pie, y cambia solo el título, la descripción, el contenido y los scripts propios. Así todas las páginas comparten exactamente la misma estructura. |
| Contadores compartidos (`NoctuaAnimaciones.contar`, fase 8) | Los contadores animados de la ficha pasan a `js/main.js` para usarlos también en Nosotros. Un bloque con el atributo `data-contadores` cuenta solo, sin JavaScript propio de la página; la ficha lo llama después de recibir los datos del coche. Los números están escritos en el HTML (por si no hay JavaScript) y se ponen a 0 hasta que el bloque entra en la pantalla. |
| El equipo con iniciales en lugar de fotos | Las personas del equipo son ficticias: poner fotos de personas reales haría creer que son ellas. Un círculo en tinta con las iniciales en naranja mantiene la identidad de la web. Son seis: los dos fundadores (los autores del trabajo) y las cuatro personas que firman las noticias. |
| El formulario de contacto reutiliza `js/formularios.js` | Es la misma validación que la del alquiler en la ficha (obligatorios, correo, teléfono, longitud mínima, casillas). Lo propio de Contacto va en `js/contacto.js` con la opción `validarExtra`: si el motivo es pedir información o alquilar un coche, hay que elegir el coche, y el error cambia según el motivo. |
| Reglas propias también en campos opcionales vacíos | `formularios.js` daba por bueno cualquier campo opcional vacío sin llamar a `validarExtra`, así que la regla del coche nunca se cumplía. Ahora un campo opcional vacío también pasa por la regla de la página. Lo detectó la prueba automática. |
| Contador de caracteres del mensaje | "Te quedan 940 caracteres." bajo el mensaje, enlazado con `aria-describedby` para que el lector de pantalla lo lea; cuando quedan menos de 100, se resalta en naranja. El máximo (1000) sale del atributo `maxlength` del HTML. |
| Contacto con el coche y el motivo ya elegidos | `contacto.html?coche=ferrari-roma&motivo=alquiler`. Todos los botones "Alquilar un coche" de la web llevan `?motivo=alquiler`. Los valores se comparan con `.filter()`: si no existen en el desplegable, se ignoran. |
| Sin mapa incrustado | Un `<iframe>` de mapas carga cookies y peticiones a otro servidor, y la política de privacidad dice que la web no usa ninguna. En su lugar, "Cómo llegar" da el metro y el aparcamiento. El enlace "Cómo llegar" del pie lleva directamente a esa parte (`contacto.html#como-llegar`), sin que la cabecera fija la tape (`scroll-margin-top`). Desde diciembre de 2026, debajo hay un mapa dibujado por nosotros, que tampoco hace ninguna petición (ver apartado 9), y el botón a OpenStreetMap ("Cómo llegar") está bajo el mapa. |
| Aviso legal y privacidad | Textos propios y breves, con los apartados que pide la LSSI-CE (datos del titular) y el RGPD (responsable, finalidad, base legal, plazos, destinatarios y derechos). Un recuadro al principio deja claro que la empresa es ficticia y que los formularios no envían datos. Se enlazan entre sí y desde el pie y la casilla de privacidad. |
| Revisión final con el validador del W3C (fase 9) | Las 11 páginas y las 2 internas pasan el validador de HTML sin errores ni avisos. Se validó también el HTML que crea jQuery (la página después de ejecutarse el JavaScript), no solo el archivo. Se corrigieron tres cosas: el `<source>` móvil de la portada necesitaba `sizes` y el ancho de la foto (`900w`); las cabeceras del comparador eran `<article>` vacíos hasta que llegan los datos (ahora `<div>`), y jQuery escribía `novalidate="true"` en los formularios, que no es válido (ahora `.prop('noValidate', true)`, que pone el atributo bien). |
| `@container` se mantiene aunque el validador de CSS lo marque | El validador de CSS del W3C da 5 errores. Tres están en la consulta de contenedor: todavía no reconoce `@container` ni la propiedad `container`. Es CSS válido (especificación CSS Containment Module Level 3 del propio W3C) y funciona en Chrome, Edge, Firefox y Safari desde 2023. Es la herramienta correcta para este caso (ver la decisión de la fase 4), así que se deja y se explica aquí. Los otros dos son del mapa de Contacto (apartado 9): `vector-effect` y `paint-order`, dos propiedades de SVG 2 que el validador tampoco conoce y que funcionan en los cuatro navegadores. Los demás mensajes son avisos: variables CSS que el validador no comprueba y prefijos de navegador. |
| Un `h2` oculto antes de las rejillas de tarjetas | La auditoría de accesibilidad (axe-core) avisó de que en Novedades, y en el catálogo en móvil, se pasaba del `h1` al `h3` de las tarjetas. Ahora hay un `h2` con la clase `visually-hidden` ("Coches en venta" y "Noticias") que solo leen los lectores de pantalla, y cada sección se etiqueta con él (`aria-labelledby`). |
| La fecha de la reserva se comprueba aunque el navegador no tenga calendario | Un navegador sin selector de fecha convierte `<input type="date">` en un campo de texto. `formularios.js` miraba el tipo que daba el navegador (`campo.type`), así que en ese caso no comprobaba la fecha y se podía pedir una cita para un día pasado. Ahora mira el atributo del HTML (`$campo.attr('type')`) y, además, que la fecha tenga el formato año-mes-día ("Escribe la fecha como año-mes-día, por ejemplo 2026-12-12."). Lo detectó la prueba en WebKit (el motor de Safari) para Windows, que no tiene calendario; el Safari actual sí lo tiene. |
| Más textos revisados | La descripción del catálogo para buscadores nombraba solo las 6 marcas del principio (ahora "Porsche, Ferrari, Lamborghini, McLaren, Aston Martin, Bentley y más"), y en Contacto dos datos empezaban en minúscula ("Con cita previa" y "Plazas para clientes…"). |
| Seis clásicos japoneses y el estado «Clásico» | Se añadieron seis deportivos japoneses de los noventa importados de Japón: Nissan Skyline GT-R (R34), Toyota Supra RZ (A80), Mazda RX-7 Type RS (FD), Honda NSX (NA1), Mitsubishi Lancer Evolution VI GSR y Nissan 300ZX Twin Turbo (Z32). Cambian el carácter del catálogo (más asequible y con historia) sin salir del estilo de la casa. Llevan un valor nuevo en `estado`, "Clásico". Como en la ampliación a 20 coches, el catálogo, los filtros de marca y tipo, las fichas, el comparador y el formulario de contacto se adaptaron solos. A mano solo se añadieron la pastilla "Clásico" en el filtro de estado (las pastillas de estado están escritas en el HTML), las cinco marcas nuevas en la fila de marcas del inicio y "clásicos" en los textos que describen la oferta (entradilla y descripción del catálogo, y el pie de todas las páginas). `catalogo.html?estado=Clásico` abre el catálogo ya filtrado. En diciembre de 2026 se quitaron tres de ellos (ver "Tres clásicos menos", más abajo): quedan el R34, el Supra y el RX-7. |
| Cifras de la versión japonesa | Son unidades del mercado japonés, así que la ficha da sus cifras: todas anuncian 280 CV por el acuerdo entre fabricantes japoneses de la época, y la velocidad máxima es 180 km/h, la del limitador que llevaban de fábrica (las versiones europeas tenían más potencia o velocidad en algunos casos). Por eso los clásicos tienen la misma potencia y la misma velocidad punta; las historias lo explican. |
| Dos versiones distintas de las previstas | El Lancer Evolution previsto era el VI Tommi Mäkinen Edition, pero no había fotos libres que se pudieran confirmar como TME; se puso el Evo VI GSR, con fotos que sí se corresponden. El RX-7 previsto era un Type R de 1996, pero las fuentes no coincidían en su peso; se puso el Type RS de 1999, con todos los datos confirmados en catálogos japoneses. |
| Los coches parecidos, de la misma época | Con los clásicos, el rival propuesto para el 911 GT3 en el comparador pasó a ser el Skyline R34, porque cuestan casi lo mismo, y la ficha del 911 lo recomendaba. `cochesParecidos` (en `js/datos.js`) mira ahora primero la época: un clásico se compara antes con otros clásicos, y un coche actual con otros actuales; después, como antes, el tipo y el precio. El 911 vuelve a tener al R8 como rival, y el R34 recomendaba el Supra, el RX-7 y el 300ZX (desde diciembre de 2026, sin el 300ZX, el Supra, el RX-7 y el 911 GT3). Lo detectó la prueba automática del comparador. |
| Los nombres con guion no se parten (`escribirSinCortes`) | El navegador puede cortar una línea justo después de un guion, y en el título de la ficha y en la tarjeta salía "Skyline GT-" en una línea y "R (R34)" en la siguiente. `NoctuaDatos.escribirSinCortes` (en `js/datos.js`) escribe el modelo palabra a palabra y mete cada palabra con guion en un `<span class="sin-corte">` con `white-space: nowrap`: "GT-R", "RX-7" o "Mercedes-AMG" bajan enteras a la línea siguiente. La usan la tarjeta, el título de la ficha y las cabeceras del comparador. Todo se escribe como texto con `.text()`. Además, el modelo del R34 se acortó a "Skyline GT-R (R34)"; la versión, V-Spec II, se cita en el resumen. |
| Reseñas en `data/resenas.json` (con su copia `.js`) | Doce reseñas inventadas pero coherentes con la web: fechas de 2025 y 2026 que no contradicen las noticias (nadie habla del alquiler antes del 30 de octubre de 2026 ni de la entrega a otras ciudades antes del 18 de octubre), detalles que ya existen (la fianza de 3000 €, los 200 km al día, la revisión de 150 puntos, el Cars & Coffee, la ruta nocturna por la sierra, la entrega del 911 GT3 en Valencia) y una de 3 estrellas con una crítica constructiva. Cada una tiene `id`, `nombre` (nombre e inicial), `ciudad`, `fecha` ISO, `estrellas` (1 a 5), `servicio` (Compra, Alquiler o Taller), `coche` (id de `coches.json` o `null`) y `texto`. Se cargan como los coches y las noticias: `NoctuaDatos.resenas()`. |
| Estrellas propias en SVG (`crearEstrellas` en `js/datos.js`) | Inspiradas en el "nivel de búsqueda" de los videojuegos, pero dibujadas por nosotros: una estrella de 5 puntas blanca con contorno negro grueso; las vacías, en gris translúcido. Cada estrella lleva dos trazados iguales (el hueco gris y la luz blanca encima), así que encenderla es solo cambiar la opacidad de la luz. El grupo lleva `role="img"` y `aria-label="Valoración: 4 de 5 estrellas"`, y cada estrella `aria-hidden="true"`: el lector de pantalla lee una frase, no cinco dibujos. |
| Las estrellas se encienden una a una | Cuando el grupo entra en la pantalla, `NoctuaAnimaciones.observar` le pone la clase `.visible` y el CSS anima cada estrella encendida con 160 ms de retraso respecto a la anterior (`--n`, puesta con `:nth-child`): crece un poco (`transform: scale`) mientras su luz parpadea (`opacity`). Con `prefers-reduced-motion` aparecen ya encendidas: hace falta una regla propia porque la regla general de movimiento reducido no anula `animation-delay`. |
| La media se calcula con jQuery (`resumirResenas`) | Recorre las reseñas con `$.each`, suma las estrellas y cuenta cuántas hay de cada número. Media = suma ÷ número de reseñas, redondeada a un decimal con `Math.round(x * 10) / 10` y escrita con `toFixed(1)` y `formatearNumero` (coma decimal): 55 ÷ 12 = 4,58 → "4,6". Si se añade una reseña al JSON, la media, el número y las barras cambian solos. |
| Barras de 5 a 1 estrellas con `transform: scaleX()` | Como en el comparador: jQuery pone la proporción (8 de 12 = 0,67) en la variable `--proporcion` y el CSS la usa en `scaleX()`, con `transform-origin` a la izquierda. Empiezan en 0 y crecen al entrar en la pantalla, una detrás de otra. El número de cada barra lleva oculto "opiniones" para el lector de pantalla ("5 estrellas: 8 opiniones"). |
| Filtro de opiniones por servicio | Botones de opción con forma de pastilla, los mismos de Novedades (Todas, Compra, Alquiler y Taller). Las tarjetas se crean una sola vez y se ocultan con el atributo `hidden`, como en el catálogo, y las que quedan entran con la animación corta `.entrando`. El contador (`role="status"`) dice "5 de 12 opiniones". |
| El carrusel no cuenta las tarjetas ocultas | En Nosotros las opiniones van en un carrusel en móvil y tablet y se filtran con `hidden`. `NoctuaCarrusel` contaba también las ocultas, que no ocupan sitio, así que el paso de una tarjeta a otra salía mal. Ahora usa `.not("[hidden]")`. Al filtrar, la fila vuelve al principio y se lanza un evento `scroll` para que el indicador ("1 / 4") se recalcule. |
| La tarjeta de reseña es un `<figure>` | La cita va en un `<blockquote>` y quién la dice en un `<figcaption>`: es la forma semántica de una cita con autor. Si el coche de la reseña ya no está en `coches.json`, la tarjeta sale sin enlace a la ficha (así no se rompe al quitar coches). El enlace "Ver el…" va dentro del `<figcaption>`, al final: en un `<figure>` el `figcaption` tiene que ser el primer o el último hijo, y al principio iba detrás (lo detectó el validador al revisar el HTML ya montado por jQuery, en el bloque 4). |
| Línea temporal "Nuestra historia, año a año" en una `<ol>` | Los hitos tienen un orden, así que son una lista ordenada; cada fecha va en `<time datetime="2012">` (o `2026-10` para un mes). Siete hitos de 2012 a diciembre de 2026, con los datos que ya da la web: los dos fundadores, el antiguo taller de la calle de Jorge Juan, la revisión de 150 puntos, el Cars & Coffee y las rutas por la sierra, la exposición para veinte coches, la entrega a domicilio y el alquiler por días (octubre de 2026, como las noticias) y los clásicos japoneses (diciembre de 2026), con "más de 1350 coches entregados", la cifra de Nosotros. |
| La línea se dibuja con el scroll (`js/nosotros.js`) | Un "lápiz" imaginario está al 70 % de la altura de la ventana. En cada fotograma con scroll (`requestAnimationFrame`, como la cabecera), jQuery calcula progreso = (posición del lápiz − principio del carril) ÷ alto del carril, con `$(window).scrollTop()`, `$(window).height()` y `.offset()`; lo limita entre 0 y 1 y lo aplica con `transform: scaleY(progreso)`. Un hito se enciende (`.hito--activo`) cuando su punto queda por encima del lápiz, y se apaga si se vuelve a subir: la línea y los hitos siempre coinciden. |
| El carril va del primer punto al último | Lo mide el JS al cargar, al cambiar el tamaño de la ventana y cuando termina de cargar la tipografía (cambia el alto de los textos). Así la línea no sigue por debajo del último hito. |
| El punto se "rellena" con `scale` | El punto es un aro naranja; dentro, un círculo naranja (`::after`) pasa de `scale(0)` a `scale(1)`. Cambiar el color de fondo no sería `transform` ni `opacity`. El texto aparece subiendo un poco (`opacity` y `translateY`). |
| Diseño de la línea temporal | Mobile-first: en móvil y tablet, una columna con la línea a la izquierda (textos algo más pequeños: ocupaba 2,45 pantallas a 360 px y ahora 1,94). Desde 992 px, la línea en el centro y los hitos alternos a izquierda y derecha; un margen negativo hace que cada hito empiece antes de que acabe el anterior (están en lados distintos) para que no queden huecos largos. |
| Sin JavaScript o con `prefers-reduced-motion` | Los estados apagados solo existen si el JS pone la clase `.linea-tiempo--animada`; con "reducir movimiento" no la pone, no escucha el scroll y marca todos los hitos encendidos, y el CSS fuerza la línea entera. Error encontrado por la prueba automática: al cambiar el tamaño de la ventana o terminar la carga, el JS volvía a calcular los hitos y los apagaba (no se notaba, porque el CSS los mostraba igual); ahora con "reducir movimiento" no se recalcula nunca. |
| Página `servicios.html` | Generada, como las demás, a partir del esqueleto de otra página (cabecera, menú y pie idénticos), con su título y su descripción para buscadores. Migas de pan e índice de apartados; cada apartado tiene su `id` (`#financiacion`, `#alquiler`, `#recompra`, `#domicilio` y `#taller`) para enlazarlo desde otras páginas, con `scroll-margin-top` para que la cabecera fija no tape el título. "Servicios" se añadió con un script al menú y al pie de las 12 páginas. |
| Menú con 7 enlaces entre 992 y 1199 px | Con "Servicios", a 992 px "Inicio" quedaba pegado al logo (0 px de hueco). Se redujeron solo en esa franja los huecos entre enlaces (de 1,2 a 0,9rem) y el relleno del botón "Alquilar un coche". Medido: 17 px de hueco a 992 px y 47 px a 1024 px, en una sola fila. Desde 1200 px no cambia nada. |
| Fórmula de la cuota en `js/datos.js` (`calcularCuota`) | Sistema francés (cuotas iguales): cuota = C · i / (1 − (1 + i)^−n), con C = precio − entrada, i = TIN ÷ 12 en tanto por uno (6,99 % → 0,005825) y n = meses. Cada cuota paga los intereses del mes sobre lo que aún se debe y devuelve una parte del préstamo; la fórmula da la cuota fija con la que la deuda queda en 0 al final. Está en un solo sitio, con las condiciones (`FINANCIACION`: TIN 6,99 %, entrada del 20 %, 60 meses, límites de los deslizadores), porque la usan la calculadora y la ficha. La cuota se redondea al euro y el total se calcula con la cuota redondeada (entrada + cuota × meses), para que cuadre con lo que se ve. |
| Caso comprobado a mano | Porsche 911 GT3, 244 900 €, entrada del 20 % y 60 meses: entrada 48 980 €, C = 195 920 €, i = 0,005825; (1,005825)^−60 ≈ 0,7058, así que cuota = 195 920 × 0,005825 ÷ 0,2942 ≈ 3878,53 → **3879 €/mes**; total = 48 980 + 3879 × 60 = **281 720 €**. Se comprobó además con una tabla de amortización mes a mes: tras 60 cuotas de 3878,53 € la deuda queda en 0. |
| Calculadora con jQuery | El desplegable se rellena desde `coches.json` agrupado por marca (como en Contacto). Los deslizadores (entrada de 0 a 50 % de 5 en 5, plazo de 24 a 96 meses de 12 en 12) recalculan con el evento `input`, mientras se arrastran. El resultado tiene `aria-live="polite"` y `aria-atomic="true"`: el lector de pantalla lo lee entero al cambiar. Cada deslizador lleva `aria-valuetext` ("20 % del precio, 48 980 €", "60 meses"), para que no se oiga solo "20". `servicios.html?coche=porsche-911-gt3#financiacion` abre la calculadora con ese coche; el valor se compara con `.filter()`, como en Contacto. |
| Línea "Financiación: desde X €/mes" en la ficha | La calcula `calcularCuota` con la entrada y el plazo por defecto, así que siempre coincide con la calculadora. Enlaza a `servicios.html?coche=<id>#financiacion`. Debajo, "Al comprarlo: 10 % en el mantenimiento en Taller Mochuelo", que enlaza a `servicios.html#taller`. Los dos enlaces no se parten de línea (`white-space: nowrap`). |
| Taller asociado ficticio: Taller Mochuelo | El nombre se buscó antes en internet y no aparece ningún taller así (se descartó "Cárabo", otra rapaz nocturna, porque Carabo es un prototipo famoso de Alfa Romeo). El mochuelo es otra rapaz nocturna, de la familia de la lechuza del logo. Dirección de ejemplo en Madrid (calle de Áncora, 31) y un recuadro "Empresa ficticia" como el del aviso legal. |
| Regla `data-validar="matricula"` en `js/formularios.js` | Formato español actual: 4 cifras y 3 consonantes, sin vocales, Ñ ni Q (`/^\d{4}[ -]?[BCDFGHJKLMNPRSTVWXYZ]{3}$/`), con espacio, guion o nada entre ellas. Se pasa a mayúsculas antes de comprobarla, así que "1234-bcd" vale. En la confirmación se escribe como "1234 BCD". |
| Código NOCTUA10 con `validarExtra` | Regla propia de la página: el código es opcional, pero si se escribe tiene que ser NOCTUA10, sin distinguir mayúsculas. Si es correcto, la confirmación añade "Descuento del 10 % aplicado". |
| Fechas locales compartidas | `fechaIso`, `aFecha` y `sumarDias` pasaron de `js/coche.js` a `js/datos.js`, porque el formulario del taller también las necesita (cita de mañana a 60 días). La ficha las usa igual que antes. En `js/coche.js` sus nombres cortos (`const sumarDias = NoctuaDatos.sumarDias`…) van arriba, antes de cargar los coches: si los datos ya estaban cargados, `.done()` se ejecuta al momento y una constante declarada más abajo todavía no existiría (Firefox dio el error "can't access lexical declaration 'sumarDias' before initialization" cuando `js/favoritos.js` empezó a pedir los coches antes). |
| Contacto y privacidad | En Contacto no hay motivo nuevo: solo el enlace "¿Mantenimiento? Pide cita en nuestro taller asociado" a `servicios.html#taller`, bajo el enlace "Ver el mapa del barrio" (antes, bajo el botón "Ver en el mapa"). La política de privacidad dice qué datos pide el formulario del taller, para qué, y que esos datos se envían a Taller Mochuelo (también ficticio) para dar la cita. |
| Favoritos en `localStorage` | La lista se guarda en el navegador con la clave `noctua-favoritos`, como texto JSON con los ids de los coches (`["porsche-911-gt3","mazda-rx-7-fd"]`): `localStorage` solo guarda textos, así que se escribe con `JSON.stringify` y se lee con `JSON.parse`. Se eligió `localStorage` porque la web no tiene servidor ni usuarios; porque, a diferencia de `sessionStorage`, no se borra al cerrar la pestaña, y porque, a diferencia de una cookie, no viaja al servidor con cada petición ni caduca sola. Solo se guardan ids, nunca datos personales. Si la lista se queda vacía, se borra la clave: no queda nada en el navegador. |
| `js/favoritos.js` y el objeto `NoctuaFavoritos` | Archivo propio, cargado en las 12 páginas después de `datos.js`, porque lo usan varias piezas: la tarjeta de coche, la ficha, la cabecera y el catálogo. Ofrece `disponible`, `es(id)`, `total()`, `cambiar(id)` y `crearBoton(coche)`. Cada vez que la lista cambia, repinta los corazones y el contador y lanza el evento `noctua:favoritos` en `document`; el catálogo lo escucha para volver a filtrar. Un solo manejador delegado (`$(document).on('click', '.boton-favorito', …)`) atiende todos los corazones, también los creados después con los datos. |
| `try/catch` alrededor de `localStorage` | Con las cookies bloqueadas o en algunos modos privados, solo leer `localStorage` ya lanza un error. Al cargar se prueba a escribir y borrar un valor; si falla, `disponible` es `false`: no se crean corazones, se oculta el enlace de la cabecera y el filtro "Solo favoritos", `?favoritos=1` no se tiene en cuenta y el resto de la web funciona igual. Si un valor guardado está roto (no es JSON o no es un array), se trata como lista vacía; los ids repetidos se quitan. |
| Ids que ya no existen | Si un coche desaparece de `coches.json` (por ejemplo, porque se ha vendido), su id se quita de la lista al cargar cualquier página (`limpiar`), para que el contador y el catálogo digan lo mismo. Los coches solo se piden si hay favoritos. Desde diciembre de 2026, además, el número de la cabecera no se pinta hasta saber qué coches existen, y una lista que llega de otra pestaña también se limpia (ver "Favoritos de coches quitados", más abajo). |
| Botón corazón | Un `<button type="button">` con `aria-pressed` ("pulsado" o no) y un `aria-label` que dice qué hará: "Añadir el Porsche 911 GT3 a favoritos" o "Quitar el Porsche 911 GT3 de favoritos". Mide 44 × 44 px (52 en la ficha). En la tarjeta va encima de la foto, arriba a la derecha (a la izquierda en la tarjeta compacta del móvil, donde a la derecha taparía el nombre). No está dentro del enlace de la tarjeta (un botón dentro de un enlace no es HTML válido y abriría la ficha): es su hermano y `z-index: 2` lo pone por encima de la capa `::after` que hace clicable toda la tarjeta. Al guardar, el corazón "late" una vez (`@keyframes latido`, solo `transform: scale`); con "reducir movimiento" no se anima. Guardado, se rellena de naranja. |
| Corazón en la ficha | Junto a "Comparar con otro", redondo y con contorno, de la altura de los botones (52 px). Lo crea `coche.js` con la misma función. Las tarjetas de "También te puede gustar", los destacados del inicio y la tarjeta de la noticia lo tienen porque salen de `crearTarjetaCoche`. |
| Contador en la cabecera | Un enlace a `catalogo.html?favoritos=1` al lado de "Alquilar un coche", en las 12 páginas. En escritorio es solo el corazón (44 × 44 px) con el número en una burbuja naranja; su nombre lo da `aria-label="Favoritos: 3 coches"` ("1 coche", "ningún coche"), que se actualiza con cada cambio. Con favoritos, el corazón se rellena del color del texto (tinta o blanco) y no de naranja, porque se fundía con la burbuja. En el menú móvil se lee "Favoritos" con el número. El corazón lo añade el JS, así que sin JavaScript el enlace no se muestra (clase `.js`). |
| Menú con el corazón | De 992 a 1199 px no cabía: "Alquilar un coche" se queda solo con un icono de llave y `aria-label="Alquilar un coche"` (con texto cabría desde unos 1040 px, pero se aplicó a toda la franja, como se pidió; en diciembre de 2026 la franja se redujo a 992-1039 px, ver "La llave, solo hasta 1039 px"). De 1200 a 1399 px el contenedor aún es fluido y a 1200 px "Inicio" quedaba pegado al logo: solo en esa franja se acercan los enlaces (de 1,9 a 1,5rem) y el hueco antes del corazón (de 2,25 a 1,75rem). Desde 1400 px, todo como antes. El menú queda siempre en una fila: hueco con el logo de 82 px a 992 px, 40 px a 1200 px y 106 px a 1440 px. |
| Filtro "Solo favoritos" en el catálogo | Una pastilla más del formulario de filtros, la primera. Se combina con la marca, el tipo, el estado, el precio, la potencia, la búsqueda y el orden; se guarda en la dirección (`?favoritos=1`), cuenta en el número del botón "Filtros" del móvil, "Borrar filtros" la quita y "Ver más" funciona igual (de 6 en 6). Si no hay favoritos, un aviso explica cómo guardarlos ("Pulsa el corazón de cualquier coche…") con el botón "Ver todos los coches"; si los hay pero otro filtro los oculta, sale el aviso de siempre. Si se quita un coche con el filtro puesto, desaparece de la lista y el foco pasa al contador, que anuncia cuántos quedan. |
| Pestañas sincronizadas | Cuando una pestaña cambia `localStorage`, el navegador lanza el evento `storage` en las demás pestañas de la web, y estas repintan sus corazones y su contador. En WebKit (Safari) con `file://` se vio en las pruebas que una pestaña deja de recibir ese evento cuando ha cambiado de página; por eso, al volver a una pestaña (`visibilitychange`), se relee la lista. También al volver con "Atrás" desde la caché del navegador (`pageshow`). |
| Privacidad: favoritos | La sección de cookies ya no dice que la web no guarda nada en el navegador: explica que, si marcas un favorito, se guardan en `localStorage` solo los ids de esos coches, sin datos personales y sin enviarlos a ningún sitio, y que se borran al quitar los favoritos o al limpiar los datos del navegador. No se muestra aviso de cookies porque solo se guardan cuando el usuario lo pide, al pulsar el corazón. |
| Sin selector de color (diciembre de 2026) | Cada color enseñaba la foto de otro coche, de otro autor y de otro lugar, así que la ficha no era realista: parecía que se podía elegir el color de una unidad concreta. Se quitaron el `fieldset` `#selector-color` de `coche.html`, su código en `js/coche.js` (muestras, `marcarColor`, `#nombre-color` y el estado inicial del color) y su CSS, y los campos `color` y `hex` de las fotos. La galería sigue igual. |
| Fotos de una sola sesión por coche | Las fotos de cada coche son ahora del mismo autor y de la misma sesión: el mismo coche, el mismo día. Algunos coches tienen menos fotos que antes (4, 3 o 2), porque no había más de esa sesión en Unsplash ni en Pexels. Al cambiarlas se borró la carpeta entera de cada coche, para que no quedaran archivos de las fotos anteriores. |
| Pexels como segundo banco de fotos | Unsplash no tenía una sesión completa de algunos coches, así que se usaron fotos de Pexels (licencia Pexels: uso libre y gratuito, también comercial, sin pedir permiso). Cada foto lleva el campo `banco` ("Unsplash" o "Pexels") y el crédito se escribe con él ("Foto: Mike Bird en Pexels"), en la ficha y en la noticia; antes " en Unsplash" iba escrito a mano en el JS. El aviso legal y la política de privacidad nombran ahora los dos bancos. |
| Las noticias tienen su propia foto | Ocho noticias usaban una foto de `img/coches/`, que ha cambiado. Para que cada noticia conserve su foto y su crédito, esas fotos se copiaron a `img/noticias/<id-de-la-noticia>-800.webp` y `-1600.webp` (se comprobó que son idénticas a las de antes) y el `archivo` de cada noticia apunta a ellas. |
| Historia sin fotos repetidas | La historia usaba `coche.fotos[(i + 1) % coche.fotos.length]`: con 2 fotos, el tercer capítulo repetía la foto del primero. Ahora se sigue con el `%` (con 3 fotos: la 2.ª, la 3.ª y la 1.ª), pero solo mientras quedan fotos sin usar en la historia (`i < coche.fotos.length`); si no, el capítulo sale sin foto y con la clase `relato__bloque--sin-foto`, que pone el texto a todo el ancho. Pasa en el Ferrari Roma, el McLaren Artura y el Maserati MC20 (2 fotos: el tercer capítulo va sin foto). |
| Tres clásicos menos | Se quitaron el Honda NSX (NA1), el Mitsubishi Lancer Evolution VI GSR y el Nissan 300ZX Twin Turbo (Z32), con sus fotos. La web pasa a tener 23 coches. El catálogo, los filtros de marca, el contador, el comparador y los desplegables se adaptan solos; a mano se quitaron Honda y Mitsubishi de la fila de marcas del inicio, se reescribió la noticia `llegan-clasicos-japoneses` (con el mismo id: ahora habla de tres clásicos, el R34, el Supra y el RX-7) y se cambió el último hito de la línea temporal de Nosotros ("Tres deportivos de los años noventa"). Ninguna reseña hablaba de ellos. |
| Taycan Turbo S Cross Turismo | Las fotos nuevas del Taycan son de un Cross Turismo (la versión familiar, con la insignia "Turbo S"), así que el coche pasa a ser un Taycan Turbo S Cross Turismo, de tipo "Familiar" como el RS 6 Avant, con los datos de la web de Porsche España (ver apartado 8). Se conserva el id `porsche-taycan-turbo-s` para no romper enlaces ni favoritos guardados. El precio pasa a 219 500 € (219 441 € redondeado, como los demás) y el alquiler, de 850 a 900 € al día, para seguir la regla del 4 al 7 por mil del precio. Se reescribieron el resumen y el tercer capítulo de la historia (ahora habla del techo, el maletero y la altura libre de un familiar), sin datos técnicos nuevos. La reseña de Sofía L. dice "el Taycan" y se deja así. |
| Favoritos de coches quitados | Si un favorito guardado es de un coche que ya no existe (por ejemplo, uno de los tres clásicos quitados), no se cuenta ni se pinta: el número de la cabecera espera a que lleguen los coches, se descartan los ids que no están en `coches.json` y la lista limpia se guarda en `localStorage`. Si los datos no cargan, se pinta la lista tal como está. Una lista que llega de otra pestaña (evento `storage`) también se limpia. |
| La llave, solo hasta 1039 px | "Alquilar un coche" se queda solo con la llave de 992 a 1039 px; desde 1040 px vuelve el texto, sin pasar el menú a dos filas. A 1040 px, con el texto, "Inicio" quedaba a 10 px del logo, así que de 1040 a 1099 px el hueco entre los enlaces y el corazón baja de 1,25 a 0,75rem. Medido en Chromium, Firefox y WebKit, en el inicio y el catálogo: una sola fila en todos los anchos; hueco con el logo de 126 px a 1039 px (solo llave), 18 px a 1040 px, 37 px a 1060 px, 73 px a 1099 px y 66 px a 1100 px. |
| Mapa propio del barrio (diciembre de 2026) | Ver el apartado 9: de dónde salen los datos, cómo se genera el SVG y cómo funcionan el zoom, el arrastre, la leyenda y los blips. |
| Descripción de la ficha con punto | La meta description se montaba como `nombre + ': ' + resumen` y salía mayúscula después de los dos puntos ("Ferrari Roma: Un…"). Ahora va un punto: "Ferrari Roma. Un cupé…". No se pasa la primera letra a minúscula porque algún resumen empieza por un nombre propio ("Aston Martin lo llama…" quedaría "aston Martin"). |
| "Cupé" y no "coupé" | Es la forma española que recoge el Diccionario de la lengua española. Se cambió en las tres apariciones de `coches.json` (Aston Martin DB12, BMW M4 y Ferrari Roma) y en una línea de este registro. |
| "Dulce vida a la italiana" | El primer capítulo del Ferrari Roma se titulaba "La dolce vita": es una expresión italiana, que debería ir en cursiva, y el JSON no permite cursiva. Se cambió por un título en español que encaja con su texto (los gran turismo que se paseaban por Roma en los años sesenta). |
| Fuera la fuente Archivo en `.woff2` | `fonts/archivo-variable.woff2` no lo cargaba ninguna página ni el CSS (se buscó "archivo-variable" en toda la web). El logo sigue usando la forma de esa fuente, pero convertida a trazados dentro del SVG, así que no necesita el archivo. |
| Los fundadores son los autores del trabajo (diciembre de 2026) | Noctua la fundan en 2012 Alejandro Huerta y Fernando Fernández, los autores del trabajo, y no "tres amigos" del equipo. Lucía Ferrer, Diego Sanz, Álvaro Méndez y Marta Ortiz pasan a ser empleados; como firman las noticias, `noticias.json` no cambia. La línea temporal dice cuándo llega cada uno: Diego en 2016, Álvaro en 2017, y Lucía y Marta en 2021. En 2017, "charlas con el equipo del taller" pasó a "charlas con los mecánicos del taller" para no repetir "equipo" en la misma frase. El equipo tiene dos tarjetas nuevas al principio y los demás ya no son "cofundadores". Con seis personas, en escritorio el equipo pasa de 4 columnas (desde 1200 px) a 3 (desde 992 px): dos filas de 3, en vez de una de 4 y otra de 2 con un hueco. En móvil y tablet sigue en el carrusel. Las reseñas no cambian: ninguna llama "fundador" a nadie, y todas son de 2025 o 2026, después de que llegue la persona que nombran. |
| Barra de estado del iPhone clara en todas las páginas (diciembre de 2026) | En un iPhone 13 con Safari (iOS 26), la barra de estado (la hora y la batería) salía clara encima de la foto del inicio. Safari 26 ya no usa `<meta name="theme-color">` para teñir sus barras: las tiñe a su manera, mirando elementos fijos pegados arriba o el fondo de la página (según pruebas de otros desarrolladores, porque Apple no lo documenta: https://www.febbbi.com/en/article/safari-26-status-bar-tinting-how-it-actually-works y https://1ar.io/updates/safari-26-liquid-glass-web/). Probamos una franja fija invisible, arriba y a todo el ancho, tinta sobre la portada y blanca con la cabecera sólida, y en el iPhone 13 la barra siguió clara. La quitamos (el HTML de las 12 páginas, su CSS y el código de `js/main.js` que le cambiaba el color y tocaba el `theme-color`): la barra de estado queda clara, como el fondo de la web, en todas las páginas, y así es igual en todas. `<meta name="theme-color" content="#12141A">` se queda como estaba, porque Chrome en Android y Safari anterior a la versión 26 la siguen usando. |
| `viewport-fit=cover` en las 12 páginas y en la guía de estilo (diciembre de 2026) | Sin él, `env(safe-area-inset-*)` vale 0 en el iPhone, así que los `env(safe-area-inset-bottom)` que ya había en el CSS (barra "Alquilar", "Volver arriba" y pie) no hacían nada; además, según https://1ar.io/updates/safari-26-liquid-glass-web/, sin él Safari 26 pinta una franja sólida (del color del `body`, claro) debajo de la página en vez de dejar que la foto llegue hasta abajo. Con él, la página llega a los bordes de la pantalla, también por detrás de la muesca en horizontal, así que se revisó todo lo que toca un borde: `--margen-lateral` es ahora `max(clamp(…), env(safe-area-inset-left), env(safe-area-inset-right))`, y como todo el contenido usa esa variable (también el relleno de `.container-xxl`, el menú móvil, los carruseles, la fila de marcas, la barra "Alquilar" y "Volver arriba"), con eso basta. Aparte, el panel de filtros del catálogo (pegado a la derecha, arriba y abajo) y "Saltar al contenido" usan `env()` directamente, y el menú móvil deja sitio abajo a la barra de inicio. Si la web se abre desde la pantalla de inicio del iPhone como app web, ocupa también la zona de la hora: `--altura-cabecera` suma `env(safe-area-inset-top)` y la cabecera baja su contenido otro tanto. En el navegador, en Android y en el ordenador todos esos `env()` valen 0 y nada cambia. |
| Portada a toda la pantalla también en el móvil (diciembre de 2026) | Antes medía `calc(100svh - 3rem)` en el móvil, para que asomara la sección siguiente; en el iPhone dejaba abajo un hueco claro de una décima parte de la pantalla, más o menos, que parecía un fallo. Primero se pasó a `100lvh` (el alto con las barras recogidas), con `100lvh - 100svh` sumado al relleno de abajo. En un iPhone 13 con Safari 26 no bastó: la barra de abajo (atrás, dirección y pestañas) flota encima de la página, y `100lvh`, `100svh` y `100dvh` acaban donde empieza esa barra, así que la diferencia vale 0 y por detrás de la barra, y por debajo, se veía la sección siguiente. Ninguna unidad de CSS mide la pantalla hasta abajo. Solución: un script en el `head` de `index.html` guarda en `--alto-pantalla` el alto de la pantalla entera (`screen.height`, que no cambia con las barras) y la portada mide `max(100lvh, var(--alto-pantalla, 0px))`: la foto llega hasta el borde de abajo, por detrás de la barra. El relleno de abajo suma lo que crece la portada por debajo de la parte visible al cargar (ese alto menos `100svh`), así que el titular y los botones se quedan donde estaban, por encima de la barra; como mínimo suma `env(safe-area-inset-bottom)` (la barra de inicio), con `max()` y no sumados, porque esa diferencia ya incluye la barra de inicio. El script solo actúa en el iPhone en vertical: `CSS.supports('-webkit-touch-callout', 'none')` solo es verdad en iOS, el lado corto de la pantalla de un iPad mide más de 600 px, y `screen.height` no gira con el iPhone (en horizontal sería el ancho). En el resto, la variable no existe, vale 0 y todo queda como antes (en el ordenador y en Chrome para Android, `100lvh` es la pantalla). Va en el `head` para que la portada tenga su alto antes de pintarse, sin saltos. Las reglas con `lvh` van en un `@supports (min-height: 100lvh)`, con `100vh` de respaldo fuera: con `var()`, el navegador no puede saltarse una línea que no entiende (la deja sin valor al calcularla), y el respaldo no serviría. Se descartó `100dvh`: al cargar vale lo mismo que `100svh` y, al desplazarse, en Chrome para Android la página daría un salto. Si en algún iPhone la página empezara por debajo de la hora, la portada pasaría unos píxeles del borde y los botones quedarían algo más arriba: no tapa nada. |
| Madrid entero dentro de la M-30 (diciembre de 2026) | El mapa del barrio se acababa a 1 km de Noctua: al arrastrarlo, se llegaba a un borde. Ahora, al alejarse, se ve todo Madrid dentro de la M-30 (7,6 × 10,9 km), dibujado por nosotros con el mismo estilo y sin depender de ningún servicio de mapas: los datos están en la web (`data/mapa-madrid.json`). El barrio sigue dentro de la página, así que se ve al momento y sin JavaScript. Detalles en el apartado 9. |
| Mover el mapa con el dedo (diciembre de 2026) | Antes el mapa de Contacto solo se arrastraba con el ratón: con el dedo se movía la página, y en el iPhone parecía roto. Ahora un dedo lo arrastra y dos lo acercan o lo alejan, con los mismos eventos de puntero que el ratón (`pointerType` "touch" y "pen" además de "mouse") y el mismo umbral de 4 px para distinguir un toque de un arrastre. `touch-action: none` en el visor y en los blips evita que el navegador desplace la página (o haga su propio zoom) mientras el dedo está sobre el mapa. La página se sigue desplazando tocando fuera del mapa, que en el móvil mide 420 px de alto. Teclado, botones y leyenda no cambian. Detalles en el apartado 9. |
| El Honda NSX vuelve, con fotos de una sola sesión | El NSX (NA1) se había quitado porque sus fotos eran de tres autores distintos. Se buscó en Unsplash y en Pexels una sesión completa de un NSX de primera generación sin modificar: la única es la de Bradley De Melo en Pexels (11 fotos del mismo coche negro, hechas el 30 de junio de 2024 en Toronto con la misma cámara). Se descartaron un Honda Prelude que aparecía como NSX, una pareja de NSX de colores distintos, un NSX con kit de carrocería ancha que parece una imagen de videojuego y otro con un turbo añadido. Las 11 fotos son verticales (4000 × 6000), así que se eligieron 4 que enseñan el coche desde todos los lados (tres cuartos delantero en la carretera y en el césped, lateral y trasera) y se recortaron a 3:2 eligiendo a mano la altura del corte para que el coche quede entero. El coche de las fotos es un Acura NSX canadiense (emblema de Acura, matrícula de Ontario y volante a la izquierda): Acura es la marca con la que Honda lo vendía en Norteamérica. Para que la ficha diga la verdad de lo que se ve, la unidad es canadiense y no japonesa: lleva las cifras de la versión norteamericana (274 CV, 285 Nm, 1365 kg y 270 km/h, sin el limitador de 180 km/h), el tercer capítulo de la historia lo explica y el equipamiento dice "Emblema de Acura (unidad canadiense)". La noticia de los clásicos pasa a hablar de cuatro coches y explica que el NSX llega de Canadá. En el inicio se volvió a añadir Honda a la fila de marcas. |

## 2. Carga de datos: GitHub Pages frente a abrir el ZIP (file://)

- **Problema:** al abrir un HTML con doble clic, su dirección empieza por `file://` y su origen es `null`.
  Los navegadores bloquean las peticiones AJAX (`$.getJSON`) a otros archivos locales por seguridad
  (Chrome siempre; Firefox desde la versión 68). En GitHub Pages no pasa porque la web se sirve por `https://`.
- **Solución:** en `http://` o `https://` (GitHub Pages) la web usa `$.getJSON('data/coches.json')`.
  En `file://` usa `data/coches.js`, que contiene los mismos datos asignados a la variable global
  `window.NOCTUA_DATOS` y se carga con una etiqueta `<script>` (las etiquetas `<script>` sí se pueden
  cargar desde `file://`). La copia `.js` también sirve de respaldo si `$.getJSON` falla en un servidor.
- **Por qué no se intenta `$.getJSON` en `file://`:** fallaría siempre y dejaría errores rojos de CORS en
  la consola. Se comprueba antes con `window.location.protocol === 'file:'`.
- **Cómo se generan las copias:** `node tools/generar-copias-js.js`. El script lee cada JSON, comprueba que
  es válido (`JSON.parse`) y escribe su copia `.js`. Así el JSON es la única fuente de los datos: si se
  edita un coche, se vuelve a ejecutar el script y no hay que tocar las copias a mano.
- **Prueba:** `docs/prueba-datos.html` muestra todos los coches y todas las noticias e indica de dónde se han
  leído. Comprobado en Chrome con doble clic (copia `.js`) y con un servidor local (`python -m http.server`,
  JSON), a 360 y 1440 px, sin errores en la consola.
- **Fuente:** MDN, "Reason: CORS request not HTTP":
  https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS/Errors/CORSRequestNotHTTP

## 3. Elementos de la web

| Elemento | Página | Origen | Funcionamiento esperado |
|---|---|---|---|
| Logo (emblema + logotipo) | Todas (cabecera y pie) | Diseño propio en SVG. Los textos están convertidos a trazados para que se vean igual sin la fuente. | Enlace a la página de inicio. |
| Favicon | Todas | Diseño propio: versión simplificada del emblema (`favicon.svg`, `favicon.ico` 16/32/48 px y `apple-touch-icon.png` 180 px). | Icono de la pestaña y del acceso directo en móviles. |
| Cabecera | Todas | Propia (HTML + CSS + jQuery). | Sobre la foto de portada es transparente con logo claro; al bajar 40 px se vuelve blanca y opaca, con logo oscuro. Con el menú móvil abierto, la barra es tinta y opaca, como el panel. En páginas sin portada lleva `data-siempre-solida` y es blanca siempre. |
| Portada (hero) | Inicio | Propia; foto de Unsplash (ver apartado 6). | Foto a pantalla completa. Al cargar, la foto se aleja ligeramente y las dos líneas del titular suben desde una "ranura" (animación CSS con `@keyframes`). |
| Menú de navegación | Todas | Propio. | En móvil y tablet: botón hamburguesa (48 px) que abre un panel a pantalla completa; se cierra con la X, con Escape o al elegir una opción. En escritorio: enlaces en fila con una línea naranja que aparece al pasar el ratón. La página actual se marca con `aria-current="page"`. |
| Enlace "Saltar al contenido" | Todas | Propio (accesibilidad). | Aparece al pulsar Tab al entrar en la página. |
| Pie de página | Todas | Propio, con la rejilla de Bootstrap. | Llamada a alquilar un coche, dirección, horario, contacto, redes, enlaces legales y la línea "Proyecto académico". El año se escribe con jQuery. |
| Botones | Todas | Propios. | Forma de píldora, mínimo 52 px de alto (táctil). Tres variantes: naranja, contorno oscuro y contorno blanco (sobre fotos). Se reducen un poco al pulsar. |
| Guía de estilo (`docs/guia-estilo.html`) | Interna | Propia. | Muestra colores, tipografías y componentes. No forma parte de la navegación. |
| Datos de los coches (`data/coches.json`) | Catálogo, ficha, comparador, inicio | Propios. Veinticuatro modelos reales (cuatro de ellos, clásicos japoneses) con datos técnicos aproximados de las webs oficiales de las marcas y de prensa del motor (ver apartado 8). Precios de venta, precios de alquiler y kilómetros orientativos. | Cada coche tiene identificador (para la URL `coche.html?id=…`), marca, modelo, tipo, estado, año, kilómetros, precio, precio del alquiler por día (`alquilerDia`), datos técnicos, textos, equipamiento y fotos. Cada foto lleva su archivo, su texto alternativo, su autor, el enlace a la original y su banco (`banco`: "Unsplash" o "Pexels"). |
| Noticias (`data/noticias.json`) | Inicio, novedades, noticia | Propias (concesionario ficticio). | Nueve noticias con fecha, categoría (Llegadas, Eventos, Entregas, Servicios), autor del equipo, foto, coche relacionado y tres párrafos. Cada una se abrirá en `noticia.html?id=…`. |
| Cargador de datos (`js/datos.js`) | Todas las que usan datos | Propio (jQuery). | Ver apartado 2. También da formato a números, precios y fechas, y crea las fotos y las tarjetas de coche. |
| Tarjeta de coche | Inicio, catálogo | Propia, generada con jQuery desde el JSON. | Foto, marca y estado, modelo, potencia, 0-100 km/h, velocidad punta, precio y tipo. Toda la tarjeta es un enlace a la ficha. Con ratón, se eleva y la foto se acerca; con teclado, se marca con un borde naranja. |
| Página de prueba de datos (`docs/prueba-datos.html`) | Interna | Propia. | Comprueba la carga de datos; no forma parte de la navegación. |
| Presentación y marcas | Inicio | Propia. | Frase grande, texto de presentación con enlace a Nosotros y la fila de marcas con las que trabajamos. Aparecen al hacer scroll. |
| Coches destacados | Inicio | Propia; datos de `coches.json`; JS en `js/inicio.js`. | Muestra con `crearTarjetaCoche` los coches marcados con `"destacado": true` (ahora cuatro), en una columna en móvil y en rejilla de 2 × 2 desde tablet. El enlace "Ver los 10 coches del catálogo" se escribe con jQuery según el número de coches del JSON. Si los datos no cargan, aparece un aviso. |
| Cómo trabajamos | Inicio | Propia. | Sección en tinta con tres pasos numerados (historial comprobado, revisión en taller y entrega a domicilio). Da ritmo entre las secciones claras. |
| Novedades del inicio | Inicio | Propia; datos de `noticias.json`; JS en `js/inicio.js`. | Las tres noticias más recientes (ordenadas por fecha). La más reciente, grande a la izquierda; las otras dos, compactas a la derecha. En escritorio, la columna de la derecha mide lo mismo que la noticia grande. Cada tarjeta abre `noticia.html?id=…`. |
| Tarjeta de noticia | Inicio, Novedades y noticia | Propia, generada con jQuery (`crearTarjetaNoticia` en `js/datos.js`). | Foto, categoría, fecha (con `<time datetime>`), título y resumen. Tres variantes: normal, destacada (más grande) y compacta (foto a un lado y sin resumen). Toda la tarjeta es un enlace; con ratón, la foto se acerca y el título se vuelve naranja; con teclado, se marca con un borde naranja. |
| Animaciones al hacer scroll | Todas | Propias (jQuery + `IntersectionObserver` en `js/main.js`; estilos en el apartado 12 del CSS). | Los elementos con el atributo `data-animar` aparecen subiendo suavemente al entrar en la pantalla, uno detrás de otro si entran a la vez. `data-animar="aparecer"` solo cambia la opacidad. Si el usuario pide menos movimiento, o el navegador no admite `IntersectionObserver`, todo se muestra directamente. |
| Antetítulo y cabecera de sección (`.antetitulo`, `.titular-seccion`) | Inicio (reutilizables) | Propios. | Etiqueta corta en mayúsculas y naranja sobre el título de la sección, y el título con un enlace a la derecha (en móvil, el enlace baja debajo). |
| Fila de marcas con enlaces | Inicio | Propia. | Cada marca abre el catálogo ya filtrado por ella (por ejemplo, `catalogo.html?marca=Porsche`). |
| Página del catálogo (`catalogo.html`) | Catálogo | Propia; datos de `coches.json`; JS en `js/catalogo.js`. | Encabezado, columna de filtros y rejilla con todos los coches (1 columna en móvil, 2 en tablet y portátil, 3 en pantallas grandes). Cada tarjeta abre `coche.html?id=…`. |
| Buscador | Catálogo | Propio (jQuery). | Filtra mientras se escribe por marca, modelo o tipo, sin tener en cuenta tildes, mayúsculas ni espacios. |
| Filtros de marca, tipo y estado | Catálogo | Propios; las opciones de marca y tipo se crean desde el JSON. | Pastillas que se pueden marcar varias a la vez (marca y tipo) o una sola (estado: Todos, Nuevo, Seminuevo o Clásico). Sin ninguna marcada, no filtran. |
| Deslizadores de precio y potencia | Catálogo | Propios (`input type="range"`). | "Precio máximo" y "Potencia mínima", con el valor escrito al lado según la RAE ("Hasta 200 000 €", "Desde 700 CV"). Filtran mientras se arrastran. |
| Ordenación | Catálogo | Propia. | Destacados primero (por defecto), precio de menor a mayor o de mayor a menor, más potentes o más recientes. Al cambiar el orden, las tarjetas entran de nuevo con una animación corta. |
| Contador de resultados | Catálogo | Propio. | "24 coches" o "7 de 24 coches". Con `role="status"`, los lectores de pantalla lo anuncian al filtrar. |
| Aviso de "ningún coche" | Catálogo | Propio. | Aparece si ningún coche cumple los filtros, con un botón para borrarlos y otro para pedirnos un coche (contacto). |
| Panel de filtros en móvil y tablet | Catálogo | Offcanvas de Bootstrap 5.3 con estilos propios. | El botón "Filtros" (con el número de filtros activos) abre el panel desde la derecha. Abajo, "Ver 7 coches" lo cierra y muestra los resultados. También se cierra con la X, con Escape o tocando fuera. |
| Formularios (`.campo`, `.pastilla`, `.deslizador`) | Catálogo y Contacto | Propios, sobre las clases de formulario de Bootstrap. | Campos y desplegables en forma de píldora de 52 px de alto con halo naranja al escribir; pastillas de 44 px; deslizadores con zona táctil de 44 px. |
| Encabezado de página interior (`.encabezado-pagina`) | Catálogo (y el resto de páginas sin portada) | Propio. | Deja sitio a la cabecera fija y da aire antes del título. |
| Ficha de coche (`coche.html?id=…`) | Ficha | Propia; datos de `coches.json`; JS en `js/coche.js`. | Una sola página para todos los coches. Se llega desde cualquier tarjeta de coche. En el menú se marca "Catálogo". |
| Migas de pan | Ficha | Propias. | "Inicio / Catálogo / Ferrari 296 GTB", con enlaces a las dos primeras. |
| Galería de fotos | Ficha | Propia (jQuery); fotos de Unsplash y Pexels (ver apartado 6). | Foto grande con flechas, contador ("1 / 4") y miniaturas. También se cambia de foto con las flechas del teclado. Debajo, el autor de la foto con enlace a la original y el banco ("Foto: @fabianerik en Unsplash"). Con una sola foto, flechas y miniaturas desaparecen. |
| Datos principales | Ficha | Propios. | Marca, estado y tipo; modelo; lema; precio de venta y de alquiler por día; botones "Alquilar este coche" (baja al formulario) y "Comparar con otro"; y año, kilómetros, combustible y tracción. |
| En cifras (contadores animados) | Ficha | Propios (jQuery `.animate()`). | Sección en tinta con potencia, par, 0-100 km/h y velocidad máxima, que suben desde 0 al entrar en la pantalla. |
| Historia (storytelling) | Ficha | Textos propios de `coches.json` (`historia`); fotos de Unsplash y Pexels. | Tres capítulos numerados con título, texto y foto, que se alternan a izquierda y derecha en escritorio y aparecen al hacer scroll. Cada capítulo usa una foto distinta; si el coche no tiene más fotos, el capítulo sale sin foto y con el texto a todo el ancho. |
| Ficha técnica y equipamiento | Ficha | Propios; datos de `coches.json`. | Tabla de 15 datos (motor, potencia, par, cambio, peso…) con el formato de la RAE y lista del equipamiento destacado. |
| Alquiler por días | Ficha | Propio; validación en `js/formularios.js` y cálculos en `js/coche.js`. | Condiciones del alquiler (de 1 a 30 días, kilómetros y seguro incluidos, requisitos y fianza). Formulario con nombre, correo, teléfono, fecha de recogida (de mañana a 90 días), fecha de devolución (de 1 a 30 días después), lugar de entrega (concesionario o domicilio), comentarios, casilla de requisitos y aceptación de la privacidad. El precio total (días × precio por día) se recalcula con jQuery al cambiar las fechas y se anuncia a los lectores de pantalla (`aria-live`). Al enviarlo, se muestra la confirmación con las fechas, los días y el total. |
| También te puede gustar | Ficha | Propia; datos de `coches.json`. | Tres coches: primero los de la misma época (clásicos o actuales), después los del mismo tipo y, por último, los de precio más parecido. |
| Comparador (`comparador.html`) | Comparador | Propio; datos de `coches.json`; JS en `js/comparador.js`. | Dos desplegables (agrupados por marca) para elegir los coches y un botón ⇄ para intercambiarlos. Debajo, la foto, el nombre con enlace a la ficha y el precio de cada coche. La foto del que gana en más datos lleva un marco verde. |
| Datos cara a cara con barras | Comparador | Propios (jQuery y CSS). | Potencia, par, 0-100 km/h, velocidad máxima, peso, kilos por CV y precio. Cada fila muestra los dos valores, dos barras que crecen desde el centro y la diferencia ("Diferencia: 110 CV" o "Empate"). El mejor, en naranja con ✓. En móvil, el botón ⇄ gira y los desplegables van uno encima del otro. |
| Novedades (`novedades.html`) | Novedades | Propia; datos de `noticias.json`; JS en `js/novedades.js`. | Las 9 noticias de la más reciente a la más antigua: la primera, grande (en horizontal en escritorio), y el resto en rejilla de 1, 2 o 3 columnas. Encima, pastillas para filtrar por categoría (Todas, Entregas, Eventos, Llegadas y Servicios) y el contador ("9 noticias" o "2 de 9 noticias"), que el lector de pantalla anuncia. |
| Página de una noticia (`noticia.html?id=…`) | Noticia | Propia; datos de `noticias.json` y `coches.json`; JS en `js/noticia.js`. | Migas de pan, categoría, título, entradilla, autor y fecha; foto a todo el ancho con su autor; texto en una columna estrecha; tarjeta del coche del que habla (si lo hay); enlaces a la noticia anterior y a la siguiente; y "Otras noticias" con las tres más recientes. En el menú se marca "Novedades". |
| Nosotros (`nosotros.html`) | Nosotros | Propia; foto de Unsplash (la misma de la noticia de la concentración, ver apartado 6). | Historia del concesionario con foto, la línea temporal, cifras en tinta, el equipo y las opiniones de clientes. Las animaciones y los contadores salen de `js/main.js`; la línea temporal y las opiniones, de `js/nosotros.js`. |
| Cifras de Nosotros | Nosotros | Propias (`NoctuaAnimaciones.contar` en `js/main.js`). | 14 años, 1350 coches, 150 puntos y 62 %, que suben desde 0 al entrar en la pantalla (en 2 columnas en móvil y 4 en escritorio). |
| Equipo | Nosotros | Propio. | Seis tarjetas (carrusel en móvil y tablet, y 3 columnas en escritorio) con iniciales, nombre, cargo y una frase. Las dos primeras son las de los fundadores. |
| Contacto (`contacto.html`) | Contacto | Propia; JS en `js/formularios.js`, `js/contacto.js` y `js/mapa.js`; coches de `coches.json`. | Formulario a la izquierda y datos a la derecha (debajo en móvil): dirección, teléfono, correo, horario y cómo llegar. Debajo, a todo el ancho, el mapa del barrio con el botón "Cómo llegar" a OpenStreetMap. |
| Formulario de contacto | Contacto | Propio (jQuery). | Nombre, correo, teléfono (opcional), motivo, coche (agrupado por marca, creado desde el JSON), mensaje con contador y casilla de privacidad. Errores junto a cada campo y resumen arriba ("Revisa los 5 campos marcados."), con el foco en el primero. Al enviarlo, una confirmación personalizada ("¡Gracias, Lucía! Hemos recibido tu solicitud para probar el Ferrari Roma…") sustituye al formulario y recibe el foco. |
| Aviso legal (`aviso-legal.html`) y Privacidad y cookies (`privacidad.html`) | Legales | Textos propios. | Columna de lectura estrecha con apartados numerados, el recuadro "Proyecto académico" y la fecha de la última actualización. Se abren desde el pie de todas las páginas. |
| Página 404 (`404.html`) | Error | Propia. | "Esta página se ha salido de la carretera.", con botones al catálogo y al inicio. Se abre si el coche o la noticia no existen y la muestra GitHub Pages para cualquier dirección inexistente. |
| Formularios (estados de error, casilla, `.tarjeta-formulario`) | Ficha y Contacto | Propios, sobre Bootstrap. | Etiquetas en negrita, campos de 52 px, borde y mensaje en naranja oscuro con un "!" cuando hay error, casilla en tinta y caja del formulario en blanco o papel según el fondo. |
| Opiniones de clientes (`#opiniones`) | Nosotros | Propia; datos de `resenas.json`; JS en `js/nosotros.js`. | Resumen arriba (media "4,6", sus estrellas, "Media de 12 opiniones", barras de 5 a 1 estrellas y una invitación a escribir una opinión), pastillas para filtrar por servicio, contador y las tarjetas de la más reciente a la más antigua: 3 columnas en escritorio y carrusel en móvil y tablet. |
| Tarjeta de reseña | Inicio y Nosotros | Propia, generada con jQuery (`crearTarjetaResena` en `js/datos.js`). | Estrellas y servicio, el texto, el nombre, la ciudad, la fecha (`formatearFecha`, en `<time datetime>`) y, si la reseña habla de un coche, "Ver el Porsche 911 GT3", que abre su ficha. |
| Opiniones del inicio | Inicio | Propia; datos de `resenas.json`; JS en `js/inicio.js`. | La media con sus estrellas y tres reseñas destacadas: la más reciente de 5 estrellas de cada servicio, para que se vea que opinan de todo lo que hacemos. En móvil y tablet, en `NoctuaCarrusel`. Enlace "Leer todas las opiniones" a `nosotros.html#opiniones`. |
| Línea temporal ("Nuestra historia, año a año") | Nosotros | Propia (HTML, CSS y `js/nosotros.js`). | Siete hitos de 2012 a 2026 entre la historia y las cifras. La línea naranja crece al bajar por la página y cada hito se enciende (su punto se rellena y su texto aparece) cuando la línea llega a él. Una columna en móvil y tablet; alternos a izquierda y derecha en escritorio. |
| Servicios (`servicios.html`) | Servicios | Propia; JS en `js/servicios.js` y `js/formularios.js`; coches de `coches.json`. | Migas, índice de apartados, calculadora de financiación, tres tarjetas (alquiler por días, recompra y entrega a domicilio) y el taller asociado con su formulario de cita. |
| Calculadora de financiación (`#financiacion`) | Servicios | Propia (jQuery). | Coche, entrada y plazo; muestra la cuota mensual, la entrada, el importe financiado y el total, con el formato de la RAE, y la nota "Cálculo orientativo, sin valor contractual. Proyecto académico.". El botón "Pedir esta financiación" abre Contacto con el coche elegido. |
| Cita en el taller asociado (`#taller`) | Servicios | Propio; validación de `js/formularios.js`. | Nombre, teléfono, correo, coche (desde el JSON, o "Otro coche"), matrícula, día (de mañana a 60 días), servicio (mantenimiento, frenos, neumáticos o preparación de la ITV), código de descuento opcional y privacidad. Al enviarlo, una confirmación personalizada recibe el foco. |
| Nuestros servicios | Inicio | Propia. | Cuatro tarjetas (financiación, alquiler, recompra y taller asociado) que llevan a su apartado; toda la tarjeta es un enlace, como la de coche. En móvil y tablet, carrusel. La entrega a domicilio no tiene tarjeta porque ya es el paso 03 de "Cómo trabajamos". |
| Corazón de favoritos | Catálogo, Inicio, ficha y noticia | Propio (SVG y `js/favoritos.js`). | Botón de 44 × 44 px encima de la foto de cada tarjeta de coche y junto a "Comparar con otro" en la ficha. Al pulsarlo se guarda o se quita el coche, late una vez y se actualizan el contador y los demás corazones de ese coche, también en otras pestañas. No abre la ficha. |
| Contador de favoritos | Todas (cabecera) | Propio (`js/favoritos.js`). | Corazón con el número de coches guardados al lado de "Alquilar un coche"; en el menú móvil, "Favoritos" y el número. Lleva al catálogo con "Solo favoritos". Oculto si el navegador no deja usar `localStorage`. |
| Filtro "Solo favoritos" | Catálogo | Propio (`js/catalogo.js`). | Deja solo los coches guardados y se combina con los demás filtros y la búsqueda. Si no hay ninguno, explica cómo añadirlos. |
| Generador de copias (`tools/generar-copias-js.js`) | Herramienta | Propio (Node.js). | Crea `data/coches.js`, `data/noticias.js` y `data/resenas.js` a partir de los JSON. |
| Mapa del barrio (`#mapa-barrio`) | Contacto | Propio: dibujo generado con `tools/generar-mapa.js` a partir de datos de OpenStreetMap (ODbL) y JS en `js/mapa.js`. | SVG de unos 60 KB dentro de la página: manzanas, calles (las grandes, más anchas), el Retiro y su estanque, rótulos girados en el sentido de cada calle, blip de Noctua, siete estaciones de metro y la ruta a pie desde Velázquez y Príncipe de Vergara. Zoom (botones y pellizco con dos dedos), "Centrar en Noctua", arrastre con el ratón o con el dedo, flechas (teclado y botones), leyenda que apaga capas y tarjeta de cada blip. Brújula, escala y marco de radar. Atribución de OpenStreetMap debajo. |
| Blips y leyenda del mapa | Contacto y guía de estilo | Propios (`js/mapa.js` y CSS). | Blip de Noctua: círculo naranja de 44 px con la lechuza del logo en blanco y un anillo que late. Blip de metro: una "M" en un círculo claro y sus líneas en una píldora oscura. Leyenda: tres botones con `aria-pressed` (Noctua, Metro y Ruta). |
| Generador del mapa (`tools/generar-mapa.js`) | Herramienta | Propio (Node.js, sin dependencias). | Descarga los datos de OSM (`--descargar`) o lee los guardados en `tools/datos-mapa/`, los proyecta a metros, calcula las manzanas y las rutas, y escribe el SVG en `contacto.html`. |

## 4. Recursos de terceros y licencias

| Recurso | Origen | Licencia |
|---|---|---|
| Bootstrap 5.3.9 | https://getbootstrap.com/ (descargado del registro npm) | MIT |
| jQuery 3.7.1 | https://jquery.com/ (descargado del registro npm) | MIT |
| Fuente Plus Jakarta Sans | Google Fonts (https://fonts.google.com/specimen/Plus+Jakarta+Sans), descargada en `fonts/` | SIL Open Font License 1.1 |
| Fuente Archivo (solo en el logo, convertida a trazados) | Google Fonts (https://fonts.google.com/specimen/Archivo) | SIL Open Font License 1.1 |
| Datos del mapa del barrio (calles, parques, agua y metro) | OpenStreetMap (https://www.openstreetmap.org/), descargados con la Overpass API y guardados en `tools/datos-mapa/`. Atribución bajo el mapa y en el aviso legal: "Datos del mapa © colaboradores de OpenStreetMap", con enlace a https://www.openstreetmap.org/copyright | Open Database License (ODbL) 1.0 |

## 5. Identidad visual

- **Nombre:** Noctua (del latín *noctua*, "lechuza"). La lechuza ve en la oscuridad: de ahí el lema "Vemos lo que otros no ven" (encontramos los coches que otros no encuentran).
- **Emblema:** la cabeza de una lechuza dibujada con líneas. Los ojos son dos anillos concéntricos, como dos faros de proyector, y las cejas forman una sola línea que recuerda la arista de un capó. Hay dos versiones del logo: texto claro (para fondos oscuros y fotos) y texto oscuro (para fondos claros).
- **Paleta (versión 2):** Papel `#F5F6F7` (fondo), Blanco `#FFFFFF` (tarjetas), Niebla `#E6E8EB` (bordes), Gris `#5E6470` (texto secundario), Tinta `#12141A` (texto y secciones oscuras) y un único acento, Naranja `#FF8A1F`, el de los ojos de la lechuza y el del Lamborghini de la portada. Para texto naranja sobre fondo claro se usa `#B85407`. Única excepción: un verde `#1E9E57` solo para el marco del coche ganador en el comparador (ver apartado 1).
- **Contraste (WCAG AA ≥ 4,5:1):** Tinta sobre Papel 17:1; Gris sobre Blanco 5,9:1; Tinta sobre Naranja (botones) 7,8:1; Naranja oscuro sobre Papel 4,5:1 y sobre Blanco 4,9:1; Gris sobre Papel 5,5:1.
- **Tipografía:** Plus Jakarta Sans para toda la web: en negrita (700 y 800) para los titulares y en grosor normal para el texto. Es moderna, redonda y muy legible.
- **Historia del diseño:** la primera versión era oscura (fondo casi negro y acento ámbar). La cambiamos por esta, más luminosa y con foto a pantalla completa, porque transmitía más energía y se parecía menos a una plantilla.

## 6. Imágenes

| Archivo | Autor | Banco | URL original |
|---|---|---|---|
| `img/portada/portada-lamborghini-*.webp` | Kevin Bhagat | Unsplash (licencia Unsplash, uso libre) | https://unsplash.com/photos/3cLpiv8h5so |
| `img/coches/porsche-911-gt3/1-*.webp` | @fabianerik | Unsplash | https://unsplash.com/photos/LKLggsMkXKk |
| `img/coches/porsche-911-gt3/2-*.webp` | @fabianerik | Unsplash | https://unsplash.com/photos/tC1SAoP9IoE |
| `img/coches/porsche-911-gt3/3-*.webp` | @fabianerik | Unsplash | https://unsplash.com/photos/wUpP5repius |
| `img/coches/porsche-911-gt3/4-*.webp` | @fabianerik | Unsplash | https://unsplash.com/photos/0YVkF3Qebg8 |
| `img/coches/porsche-taycan-turbo-s/1-*.webp` | @eugene_tkachenko | Unsplash | https://unsplash.com/photos/ZFpZnFE8Lfc |
| `img/coches/porsche-taycan-turbo-s/2-*.webp` | @eugene_tkachenko | Unsplash | https://unsplash.com/photos/zvQbgs2LE-4 |
| `img/coches/porsche-taycan-turbo-s/3-*.webp` | @eugene_tkachenko | Unsplash | https://unsplash.com/photos/J6Cktv8qVdQ |
| `img/coches/lamborghini-urus-s/1-*.webp` | @avenir_visuals | Unsplash | https://unsplash.com/photos/wA0UZkPw7tg |
| `img/coches/lamborghini-urus-s/2-*.webp` | @avenir_visuals | Unsplash | https://unsplash.com/photos/vg_q1clPgmw |
| `img/coches/lamborghini-urus-s/3-*.webp` | @avenir_visuals | Unsplash | https://unsplash.com/photos/tu3ou49YAEE |
| `img/coches/lamborghini-aventador-s-roadster/1-*.webp` | Radu Daniel | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/7391654/ |
| `img/coches/lamborghini-aventador-s-roadster/2-*.webp` | Radu Daniel | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/7391655/ |
| `img/coches/lamborghini-aventador-s-roadster/3-*.webp` | Radu Daniel | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/7391652/ |
| `img/coches/lamborghini-aventador-s-roadster/4-*.webp` | Radu Daniel | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/7391663/ |
| `img/coches/ferrari-296-gtb/1-*.webp` | @yevhen_melnychenko | Unsplash | https://unsplash.com/photos/jho7ToYeXCg |
| `img/coches/ferrari-296-gtb/2-*.webp` | @yevhen_melnychenko | Unsplash | https://unsplash.com/photos/A2slsj97CgE |
| `img/coches/ferrari-296-gtb/3-*.webp` | @yevhen_melnychenko | Unsplash | https://unsplash.com/photos/DCJmrU-S7ms |
| `img/coches/ferrari-f8-tributo/1-*.webp` | @lance_asper | Unsplash | https://unsplash.com/photos/Wl6OeSGyOf4 |
| `img/coches/ferrari-f8-tributo/2-*.webp` | @lance_asper | Unsplash | https://unsplash.com/photos/zYKkpnBRpTw |
| `img/coches/ferrari-f8-tributo/3-*.webp` | @lance_asper | Unsplash | https://unsplash.com/photos/dxJ80oNvnhE |
| `img/coches/mclaren-720s/1-*.webp` | @bylukemiller | Unsplash | https://unsplash.com/photos/ioUcNuE7RLk |
| `img/coches/mclaren-720s/2-*.webp` | @bylukemiller | Unsplash | https://unsplash.com/photos/Qqcm_3e3hjM |
| `img/coches/mclaren-720s/3-*.webp` | @bylukemiller | Unsplash | https://unsplash.com/photos/5JPCIIOdrM8 |
| `img/coches/mclaren-720s/4-*.webp` | @bylukemiller | Unsplash | https://unsplash.com/photos/xxMohUxZ9VQ |
| `img/coches/audi-r8-v10-performance/1-*.webp` | @damian_ochrymowicz | Unsplash | https://unsplash.com/photos/irJBOCTUKjk |
| `img/coches/audi-r8-v10-performance/2-*.webp` | @damian_ochrymowicz | Unsplash | https://unsplash.com/photos/Io29abHt1-4 |
| `img/coches/audi-r8-v10-performance/3-*.webp` | @damian_ochrymowicz | Unsplash | https://unsplash.com/photos/Dhol4s3fS_Y |
| `img/coches/audi-rs6-avant-performance/1-*.webp` | @marcelhoberg | Unsplash | https://unsplash.com/photos/fzx43lY7SZc |
| `img/coches/audi-rs6-avant-performance/2-*.webp` | @marcelhoberg | Unsplash | https://unsplash.com/photos/Cjl-cs9HcJQ |
| `img/coches/audi-rs6-avant-performance/3-*.webp` | @marcelhoberg | Unsplash | https://unsplash.com/photos/hpU_J64SLMQ |
| `img/coches/audi-rs6-avant-performance/4-*.webp` | @marcelhoberg | Unsplash | https://unsplash.com/photos/R7e2lWraK_Q |
| `img/coches/mercedes-amg-gt-r/1-*.webp` | @paul_steiner | Unsplash | https://unsplash.com/photos/MBBi_esPx3g |
| `img/coches/mercedes-amg-gt-r/2-*.webp` | @paul_steiner | Unsplash | https://unsplash.com/photos/tU6yLqBstQ0 |
| `img/coches/mercedes-amg-gt-r/3-*.webp` | @paul_steiner | Unsplash | https://unsplash.com/photos/i_U7kBodjk8 |
| `img/coches/aston-martin-db12/1-*.webp` | @rm_reins | Unsplash | https://unsplash.com/photos/3l7h85vODVg |
| `img/coches/aston-martin-db12/2-*.webp` | @rm_reins | Unsplash | https://unsplash.com/photos/vpoVtOZpz3o |
| `img/coches/aston-martin-db12/3-*.webp` | @rm_reins | Unsplash | https://unsplash.com/photos/iOkjkU9umTE |
| `img/coches/bentley-continental-gt-speed/1-*.webp` | Tima Miroshnichenko | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/6872163/ |
| `img/coches/bentley-continental-gt-speed/2-*.webp` | Tima Miroshnichenko | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/6872600/ |
| `img/coches/bentley-continental-gt-speed/3-*.webp` | Tima Miroshnichenko | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/6873074/ |
| `img/coches/bentley-continental-gt-speed/4-*.webp` | Tima Miroshnichenko | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/6872161/ |
| `img/coches/bmw-m4-competition/1-*.webp` | @timoaltay | Unsplash | https://unsplash.com/photos/jKSojCw1zsc |
| `img/coches/bmw-m4-competition/2-*.webp` | @timoaltay | Unsplash | https://unsplash.com/photos/hgJIOFWgyjs |
| `img/coches/bmw-m4-competition/3-*.webp` | @timoaltay | Unsplash | https://unsplash.com/photos/AWQhfWfou4Y |
| `img/coches/porsche-cayenne-turbo-gt/1-*.webp` | @ricoreynaldii | Unsplash | https://unsplash.com/photos/BRTO8ru7-M8 |
| `img/coches/porsche-cayenne-turbo-gt/2-*.webp` | @ricoreynaldii | Unsplash | https://unsplash.com/photos/Dnwgwb1FtiA |
| `img/coches/porsche-cayenne-turbo-gt/3-*.webp` | @ricoreynaldii | Unsplash | https://unsplash.com/photos/CPxS-W7zGjo |
| `img/coches/mercedes-amg-g-63/1-*.webp` | @alexisamz | Unsplash | https://unsplash.com/photos/qfniR1cYiOI |
| `img/coches/mercedes-amg-g-63/2-*.webp` | @alexisamz | Unsplash | https://unsplash.com/photos/a8OX-4Cy81E |
| `img/coches/mercedes-amg-g-63/3-*.webp` | @alexisamz | Unsplash | https://unsplash.com/photos/kLtC_1LSeec |
| `img/coches/mercedes-amg-g-63/4-*.webp` | @alexisamz | Unsplash | https://unsplash.com/photos/5CsHwC0AuJs |
| `img/coches/lamborghini-huracan-evo/1-*.webp` | Mohit Hambiria | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/30200135/ |
| `img/coches/lamborghini-huracan-evo/2-*.webp` | Mohit Hambiria | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/30200134/ |
| `img/coches/lamborghini-huracan-evo/3-*.webp` | Mohit Hambiria | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/30200578/ |
| `img/coches/lamborghini-huracan-evo/4-*.webp` | Mohit Hambiria | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/30200137/ |
| `img/coches/mclaren-artura/1-*.webp` | Mohammad Hammad | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/29925784/ |
| `img/coches/mclaren-artura/2-*.webp` | Mohammad Hammad | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/30029172/ |
| `img/coches/audi-rs-e-tron-gt/1-*.webp` | @stablevehiclecontracts | Unsplash | https://unsplash.com/photos/jFKH2XsRQC8 |
| `img/coches/audi-rs-e-tron-gt/2-*.webp` | @stablevehiclecontracts | Unsplash | https://unsplash.com/photos/DLw7vqlj_bE |
| `img/coches/audi-rs-e-tron-gt/3-*.webp` | @stablevehiclecontracts | Unsplash | https://unsplash.com/photos/eOW_dwMxCfs |
| `img/coches/audi-rs-e-tron-gt/4-*.webp` | @stablevehiclecontracts | Unsplash | https://unsplash.com/photos/j5zisQWBWTo |
| `img/coches/ferrari-roma/1-*.webp` | Mike Bird | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/9761025/ |
| `img/coches/ferrari-roma/2-*.webp` | Mike Bird | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/9761026/ |
| `img/coches/maserati-mc20/1-*.webp` | WAVYVISUALS | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/18425524/ |
| `img/coches/maserati-mc20/2-*.webp` | WAVYVISUALS | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/18425523/ |
| `img/coches/nissan-skyline-gt-r-r34/1-*.webp` | @edokov95 | Unsplash | https://unsplash.com/photos/RutjacAVKkA |
| `img/coches/nissan-skyline-gt-r-r34/2-*.webp` | @edokov95 | Unsplash | https://unsplash.com/photos/91EjEUuADpg |
| `img/coches/nissan-skyline-gt-r-r34/3-*.webp` | @edokov95 | Unsplash | https://unsplash.com/photos/q6ZID5f-fmM |
| `img/coches/nissan-skyline-gt-r-r34/4-*.webp` | @edokov95 | Unsplash | https://unsplash.com/photos/O0dW9FWqbx8 |
| `img/coches/toyota-supra-a80/1-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/HyaieqrCyQ4 |
| `img/coches/toyota-supra-a80/2-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/bfl5SU55Q_A |
| `img/coches/toyota-supra-a80/3-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/CXtL7FmCGqs |
| `img/coches/mazda-rx-7-fd/1-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/3LsEGYLCdFs |
| `img/coches/mazda-rx-7-fd/2-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/2WdnaGXyGzY |
| `img/coches/mazda-rx-7-fd/3-*.webp` | @shoham_avisrur | Unsplash | https://unsplash.com/photos/eqfZ-Vz8q4o |
| `img/coches/honda-nsx-na1/1-*.webp` | Bradley De Melo | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/27083454/ |
| `img/coches/honda-nsx-na1/2-*.webp` | Bradley De Melo | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/26936242/ |
| `img/coches/honda-nsx-na1/3-*.webp` | Bradley De Melo | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/27083452/ |
| `img/coches/honda-nsx-na1/4-*.webp` | Bradley De Melo | Pexels (licencia Pexels, uso libre) | https://www.pexels.com/es-es/foto/27083455/ |
| `img/noticias/llegan-clasicos-japoneses-*.webp` | @madeditz1980 | Unsplash | https://unsplash.com/photos/OBYQ-8AnqDI |
| `img/noticias/llega-ferrari-296-gtb-verde-*.webp` | @nurlanisazade | Unsplash | https://unsplash.com/photos/NdD6o3LPTYY |
| `img/noticias/entrega-porsche-911-gt3-verde-*.webp` | @rm_reins | Unsplash | https://unsplash.com/photos/KGXraiX_Ih8 |
| `img/noticias/alquiler-por-dias-urus-s-*.webp` | @autotraderuk | Unsplash | https://unsplash.com/photos/ADbmV6n5hIE |
| `img/noticias/nuevo-servicio-entrega-domicilio-*.webp` | @tyler_clemmensen | Unsplash | https://unsplash.com/photos/TRKMvwNypQs |
| `img/noticias/ruta-nocturna-sierra-madrid-*.webp` | @philip_blank | Unsplash | https://unsplash.com/photos/sOKa1R8dXpU |
| `img/noticias/entrega-audi-rs6-avant-familia-*.webp` | @_willpic | Unsplash | https://unsplash.com/photos/db7i-Lusoao |
| `img/noticias/despedida-audi-r8-*.webp` | @tyler_clemmensen | Unsplash | https://unsplash.com/photos/d1Jum1vVLew |
| `img/noticias/concentracion-*.webp` | @anewevisual | Unsplash | https://unsplash.com/photos/xuyESt8KM8g |

Las fotos de Unsplash tienen su licencia (https://unsplash.com/license) y las de Pexels, la licencia Pexels
(https://www.pexels.com/es-es/license/): las dos permiten el uso gratuito, también comercial, sin pedir permiso. Se
agradece citar al autor, y lo hacemos aquí, en la ficha de cada coche y en cada noticia ("Foto: Mike Bird en Pexels").
Las fotos se recortaron a 3:2 y se convirtieron a WebP en dos tamaños (800 y 1600 px).

En diciembre de 2026 se cambiaron las fotos de los 23 coches: ahora todas las de cada coche son del mismo autor y de
la misma sesión (el mismo coche, el mismo día), y se comprobó la licencia de cada una (ninguna es de Unsplash+). La
primera foto de cada coche es la de la tarjeta y la foto grande de la ficha. El Ferrari Roma, el McLaren Artura y el
Maserati MC20 tienen solo 2 fotos, porque no había más de la misma sesión. Avisos sobre algunas fotos: las del Taycan
son de un Cross Turismo (por eso cambió el modelo, ver apartado 1); en la del Bentley no se ve si es la versión Speed
(el texto alternativo dice "Continental GT"); el autor de las del MC20 las titula "MC20 Cielo" (el descapotable, con
el techo puesto, igual a simple vista que el cupé); en la primera del Ferrari Roma se ve el cartel de Ferrari de un
concesionario de la marca, y dos fotos del G 63 son de noche en una gasolinera (se ve el logo de TotalEnergies).

Las noticias conservan las fotos que tenían, copiadas a `img/noticias/<id-de-la-noticia>-*.webp` (antes apuntaban a
fotos de `img/coches/` que han cambiado).

## 6 bis. Pruebas de la fase 3 (página de inicio)

- **Cómo:** `index.html` abierto con doble clic (`file://`) y con un servidor local (`python -m http.server`),
  a 360, 768, 1024 y 1440 px, en Chrome y Edge. En cada caso se recorrió la página entera haciendo scroll.
- **Qué se comprobó:** sin errores en la consola ni archivos que no carguen; sin scroll horizontal; ninguna
  foto rota; 4 coches destacados y 3 noticias; todos los elementos animados terminan visibles. También que,
  con "reducir movimiento" activado, todo se ve sin hacer scroll, y que, sin JavaScript, no se oculta nada.
- **Cambio de tipografía:** el commit "Corrección del modo oscuro o claro de la página" retiró las fuentes
  del primer boceto (Syne y Hanken Grotesk) para que la web tenga un único estilo. Como el CSS todavía pedía
  Syne para los titulares, la consola daba un error 404 y cada dispositivo mostraba los títulos con una fuente
  de respaldo distinta (Arial Black en Windows y Mac, la del sistema en Android). Se quitó el `@font-face` de
  Syne y su licencia, y los titulares pasaron a Plus Jakarta Sans en negrita. Así la página se ve igual en
  todos los dispositivos y sin errores.

## 6 ter. Pruebas de la fase 4 (catálogo)

- **Cómo:** igual que en la fase 3 (doble clic y servidor local; 360, 768, 1024 y 1440 px; Chrome y Edge).
  Además, una prueba automática que usa el catálogo como lo haría una persona: marca filtros, escribe en el
  buscador, mueve los deslizadores, cambia el orden, usa el teclado y abre y cierra el panel en el móvil.
- **Qué se comprobó (28 comprobaciones por navegador y modo, todas correctas):** Porsche da 2 coches;
  Porsche + SUV, ninguno y aparece el aviso; "Borrar filtros" vuelve a los 10 y limpia la dirección; "aventador",
  "rs6", "FERRARI" y "suv" encuentran lo esperado; hasta 200 000 € salen 3 coches y desde 700 CV, 5; el orden por
  precio y por potencia es correcto; la barra espaciadora marca una pastilla; `?marca=Ferrari&orden=precio-desc`
  abre el catálogo filtrado y ordenado; una dirección con valores raros no rompe nada; la marca del inicio abre
  el catálogo filtrado; en el móvil, el panel se abre, muestra "Ver 2 coches", se cierra con ese botón y con
  Escape, y el botón "Filtros" muestra 1 filtro activo. Sin errores en la consola.
- **Fallos encontrados y corregidos:** (1) con `?precio=abc` el deslizador se ponía en el punto medio y ocultaba
  un coche; (2) de 992 a 1199 px y desde 1400 px la tarjeta medía unos 285 px y "0-100 km/h" se partía en dos
  líneas (se midió el ancho de cada dato: 74 px). Se corrigió con la consulta de contenedor y se volvió a medir.

## 6 quater. Pruebas de la fase 5 (ficha de coche)

- **Cómo:** igual que en las fases anteriores (doble clic y servidor local; 360, 768, 1024 y 1440 px; Chrome
  y Edge), con el Ferrari 296 GTB (solo 2 fotos) y el Porsche Taycan (4 fotos y 3 colores). Además, una
  prueba automática de 38 comprobaciones por navegador y modo.
- **Qué se comprobó (todo correcto):** título de la pestaña, h1, migas y precio con el formato de la RAE; al
  elegir el color Verde del 911 GT3 se ve su foto, se marca su miniatura y el contador dice "3 / 4"; la flecha y
  la tecla → avanzan y vuelven a la primera; una foto sin color mantiene el color anterior; los contadores
  terminan en 510, 450, 3,4 y 311; 3 capítulos de historia, 15 datos técnicos y 5 de equipamiento; los coches
  relacionados no incluyen el propio y empiezan por los del mismo tipo. Formulario: enviado vacío avisa de 6
  campos y lleva el foco al primero; detecta correo, teléfono y fecha pasada no válidos; no deja elegir la tarde
  de un sábado; el error desaparece al corregir; al enviarlo bien muestra la confirmación con el día de la
  semana. Las 10 fichas cargan; `coche.html?id=no-existe` y `coche.html` llevan a la 404; desde el catálogo se
  llega a la ficha y el menú marca "Catálogo". Sin errores en la consola, sin scroll horizontal y sin fotos rotas.

## 6 quinquies. Pruebas de la fase 6 (comparador)

- **Cómo:** igual que en las fases anteriores (doble clic y servidor local; 360, 768, 1024 y 1440 px; Chrome
  y Edge). La prueba automática (unas 35 comprobaciones por navegador y modo) calcula por su cuenta, a partir
  de `coches.json`, quién debe ganar cada dato, y lo compara con lo que muestra la página.
- **Qué se comprobó (todo correcto):** sin parámetros se comparan el 911 GT3 y el R8; 10 coches en 6 grupos
  por marca; 7 filas; la dirección guarda la pareja; el coche elegido en un lado está desactivado en el otro;
  ganadores, resumen oculto y marco verde (solo en la foto del ganador, y en ninguna si empatan) correctos en
  5 parejas distintas; empate en potencia entre el F8 Tributo y el 720S (720 CV
  los dos); precio "244 900 €" y kilos por CV "2,90 kg/CV"; la barra de potencia del 911 mide 510/952 y crece
  desde el centro; el botón ⇄ intercambia coches, cabeceras y ganadores; del nombre se va a la ficha y desde la
  ficha, "Comparar con otro" vuelve con ese coche y su rival; `?coches=` con un coche repetido o con ids que no
  existen elige una pareja válida. En móvil, sin scroll horizontal y con las 7 filas visibles al bajar. Sin
  errores en la consola.
- **Errores encontrados y corregidos:** el botón ⇄ dejaba la página sin coche (ver apartado 1) y la unidad
  podía quedarse sola en otra línea (ahora va unida a la cifra). La ficha se volvió a probar tras mover
  `cochesParecidos` a `js/datos.js`: todo correcto.

## 6 sexies. Pruebas de la ampliación a 20 coches

- **Cómo:** se repitieron las pruebas automáticas del catálogo, la ficha y el comparador (Chrome y Edge, con
  doble clic y con servidor local), ajustadas a 20 coches, y la revisión general de inicio, catálogo, comparador
  y varias fichas nuevas a 360, 768, 1024 y 1440 px.
- **Qué se comprobó (todo correcto):** el catálogo muestra 20 coches y los filtros nuevos (Gran turismo y las
  cuatro marcas nuevas); "Porsche" da 3 coches, "suv" encuentra Urus S, Cayenne Turbo GT y G 63, y "huracan"
  (sin tilde) encuentra el Huracán EVO; hasta 200 000 € salen 8 coches; el más barato es ahora el RS e-tron GT.
  Las cuatro marcas nuevas del inicio abren el catálogo filtrado. Las 20 fichas cargan con sus fotos. El
  comparador tiene 20 coches en 10 grupos y acierta los ganadores en 7 parejas (dos de ellas con coches nuevos);
  el rival propuesto para el 720S es ahora el Huracán EVO (mismo tipo y 10 000 € de diferencia). Sin errores en la
  consola, sin scroll horizontal y sin fotos rotas.

## 6 septies. Pruebas de la fase 7 (Novedades y noticia)

- **Cómo:** igual que en las fases anteriores (doble clic y servidor local; 360, 768, 1024 y 1440 px; Chrome
  y Edge). Además, una prueba automática de 30 comprobaciones por navegador y modo, que compara la página con
  `noticias.json`.
- **Qué se comprobó (todo correcto):** Novedades muestra las 8 noticias de la más reciente a la más antigua, la
  primera en horizontal a 1440 px, con las pastillas Todas, Entregas, Eventos, Llegadas y Servicios; "Eventos"
  deja 2 ("2 de 8 noticias"), la más reciente sigue siendo la grande y la dirección lo guarda; "Todas" vuelve a 8
  y limpia la dirección; las flechas del teclado cambian de categoría; `?categoria=Llegadas` abre con 3, y una
  categoría inventada o en minúsculas muestra todas. Las 8 noticias cargan con su título (también en la pestaña),
  sus párrafos, autor, fecha, foto (sin carga diferida) y enlace al autor de la foto; el coche relacionado
  aparece solo cuando lo hay y es el correcto; la anterior y la siguiente son las que tocan por fecha (la más
  reciente no tiene siguiente y la más antigua no tiene anterior); "Otras noticias" muestra 3 y no repite la
  actual; el menú marca "Novedades". `noticia.html?id=no-existe` y `noticia.html` llevan a la 404, y las tarjetas
  del inicio y de Novedades llevan a su noticia. Sin errores en la consola, sin scroll horizontal y sin fotos rotas.

## 6 octies. Pruebas de la fase 8 (Nosotros, Contacto y páginas legales)

- **Cómo:** igual que en las fases anteriores (doble clic y servidor local; 360, 768, 1024 y 1440 px; Chrome
  y Edge). Además, una prueba automática de 37 comprobaciones por navegador y modo.
- **Qué se comprobó (todo correcto):** en Nosotros, el menú marca "Nosotros", hay 4 personas y las cifras están a 0
  hasta que se ven y terminan en 14, 1350, 150 y 62. En Contacto, el desplegable tiene los 20 coches en 10 marcas
  y "Ninguno en concreto"; enviarlo vacío da "Revisa los 5 campos marcados.", lleva el foco al nombre, no marca el
  teléfono (es opcional) y pone `aria-invalid`; un correo sin dominio, un teléfono de 3 cifras y un mensaje de 4
  letras dan su error; con el motivo "Reservar una prueba" y sin coche sale "Elige el coche que quieres probar.",
  que desaparece al cambiar a "Tasación" o al elegir el coche; el contador baja al escribir y se resalta cuando
  quedan pocos; el envío correcto muestra "¡Gracias, Lucía!" con el coche, el correo y el teléfono, y recibe el
  foco. `?coche=ferrari-roma&motivo=informacion` llega con los dos elegidos y valores inventados se ignoran. El
  botón "Reservar prueba" de la cabecera abre Contacto con el motivo elegido; "Cómo llegar" del pie baja a esa
  parte sin quedar debajo de la cabecera; la casilla enlaza a la política de privacidad. Las dos páginas legales
  cargan con su título y su recuadro. Ningún enlace interno de las 11 páginas está roto. La ficha de coche sigue
  contando bien tras mover los contadores a `main.js`. Sin errores en la consola y sin scroll horizontal.

## 6 nonies. Revisión final (fase 9)

- **Validación W3C:** las 13 páginas (11 de la web y 2 internas) pasan el validador de HTML
  (https://validator.w3.org/nu/) sin errores ni avisos, tanto el archivo como el HTML que crea jQuery en
  inicio, catálogo, ficha, comparador, Novedades, noticia, Nosotros y Contacto (con los errores del
  formulario a la vista). El CSS (https://jigsaw.w3.org/css-validator/) solo da los 2 errores de `@container`
  explicados en el apartado 1.
- **Navegadores:** las 11 páginas en Chrome, Edge, Firefox y WebKit (el motor de Safari), con doble clic y con
  servidor local, a 360, 768, 1024 y 1440 px: 88 combinaciones por navegador, todas sin errores en la consola,
  sin peticiones fallidas, sin scroll horizontal, sin fotos rotas, con todos los elementos animados visibles y
  con la tipografía cargada. Las pruebas automáticas de catálogo, ficha, comparador, Novedades y fase 8 pasan
  en los cuatro. Firefox anota en la consola una descarga cancelada (`NS_BINDING_ABORTED`) cuando una ficha o
  noticia inexistente salta a la 404 antes de terminar de cargar la tipografía: es lo esperado al salir de una
  página, no un error de la web. En las capturas de página completa de Firefox y WebKit la cabecera fija salía
  desplazada; con capturas normales se comprobó que está bien colocada (es un efecto de cómo esas
  herramientas unen la captura).
- **Accesibilidad:** auditoría con axe-core (el mismo motor que usa Lighthouse para su nota de accesibilidad),
  reglas WCAG 2.1 y 2.2 A y AA y buenas prácticas, en las 11 páginas a 360 y 1440 px, con el menú móvil abierto
  y con los formularios mostrando errores. Solo salió el orden de los títulos en Novedades y en el catálogo
  (corregido, ver apartado 1); ahora, 0 problemas. Los contrastes de la paleta se calcularon con la fórmula
  de las WCAG (apartado 5).
- **Ortografía:** se revisaron uno a uno todos los textos: las 11 páginas, los textos alternativos y las
  descripciones, los 20 coches, las 8 noticias, todos los mensajes del JavaScript, `README.md`, `LEEME.txt` y
  este documento. Se comprobaron también los números con el formato de la RAE y que los días de la semana de
  las noticias coinciden con su fecha (el domingo 15 de noviembre y el sábado 3 de octubre de 2026).
- **Datos de los coches:** ver apartado 8.
- **Repaso general:** sin restos de depuración (`console.log`, `TODO`); todas las fotos con `width` y
  `height` y con `loading="lazy"` salvo las que se ven al abrir la página (logo, portada y foto principal de
  la ficha y de la noticia); 11 páginas sin ningún enlace interno roto. La web ocupa 14 MB, la mayor parte
  en fotos WebP.

## 6 decies. Cambio de la prueba de conducción por el alquiler por días

- **Qué cambió:** el servicio principal de la web pasó de "reservar una prueba" a "alquilar un coche". Los botones
  de la cabecera, la portada y el pie llevan ahora a `contacto.html?motivo=alquiler` con el texto "Alquilar un
  coche"; en la portada, "Alquilar un coche" es el botón naranja (`boton--principal`) y "Ver el catálogo" pasa a
  ser el de contorno blanco (`boton--claro`). La ficha muestra el precio del alquiler por día y su formulario
  calcula el total. En Contacto, el motivo "Reservar una prueba" se sustituyó por "Alquilar un coche".
- **Datos:** cada coche de `coches.json` tiene el campo nuevo `alquilerDia` (euros al día, orientativo). La
  noticia del Urus S de demostración pasó a anunciar el nuevo servicio de alquiler (categoría Servicios) y la
  del Ferrari 296 GTB habla ahora de alquilarlo. Se regeneraron las copias `.js` con
  `node tools/generar-copias-js.js`.
- **Textos:** se actualizaron la política de privacidad (qué datos pide el formulario y para qué), la
  descripción de Marta Ortiz en Nosotros, la guía de estilo y este registro. Las pruebas de las fases
  anteriores (apartados 6 quater y 6 octies) describen la web tal como era entonces, con la prueba de conducción.

## 6 undecies. Adaptación a móvil y tablet (páginas más cortas)

**Problema:** en el móvil la web era demasiado larga (el catálogo medía 14 pantallas y el pie, 1,6). **Objetivo:**
que en móvil (< 768 px) y tablet (768-991 px) se vea como la web de una marca profesional, sin perder ningún
contenido, y que el escritorio (≥ 992 px) quede exactamente igual. Todo con HTML, CSS, jQuery y Bootstrap: sin
bibliotecas nuevas.

### Decisiones

| Qué | Cómo | Por qué |
|---|---|---|
| **Carrusel reutilizable** (`.carrusel` en el CSS, apartado 18; `NoctuaCarrusel.preparar()` en `js/main.js`) | La fila de tarjetas pasa a deslizarse en horizontal con `overflow-x: auto` y `scroll-snap`. En móvil cada tarjeta ocupa el 82 % del ancho y en tablet el 44 % (se ven unas 2,2), para que asome la siguiente. El JS añade los botones "Anterior" y "Siguiente" (44 × 44 px, con `aria-label`), el indicador "2 / 4" y el manejo con las flechas del teclado. | Las listas de elementos parecidos (coches, noticias, pasos, personas) ocupaban varias pantallas en vertical. Deslizar en horizontal es el gesto natural en el móvil y no se pierde ninguna tarjeta. |
| Dónde se usa | Inicio (coches destacados, novedades y "Cómo trabajamos"), ficha ("También te puede gustar"), noticia ("Otras noticias") y Nosotros (el equipo). | Son las listas de elementos iguales. Los que se rellenan desde el JSON se preparan en el `.done()`, cuando ya han llegado las tarjetas; los escritos en el HTML, en `main.js`. |
| Sus estilos van dentro de `@media (max-width: 991.98px)` | Es la única excepción al enfoque mobile-first. | Las columnas de Bootstrap (`col-md-6`, `col-lg-4`) tienen la misma especificidad que nuestras reglas: si el carrusel se escribiera para todos los anchos, en escritorio habría que volver a poner cada columna a mano. Así, desde 992 px no se aplica ni una línea y el escritorio no cambia. Es el mismo corte que Bootstrap usa en el panel de filtros (`offcanvas-lg`). |
| Botones con `aria-disabled` en vez de `disabled` | Al principio "Anterior" y al final "Siguiente" se ven atenuados y no hacen nada. | Un botón `disabled` pierde el foco: quien usa el teclado se quedaría sin saber dónde está. |
| Pista de que la fila sigue | Las tarjetas se desvanecen en el borde derecho con `mask-image`; la barra de desplazamiento está oculta. Al llegar al final, el JS quita el desvanecido. | Una máscara vale para cualquier fondo (claro u oscuro), a diferencia de un degradado de color encima. |
| `role="region"`, `aria-label` y `tabindex="0"` | Solo en los `<div>`; las listas (`<ol>` y `<ul>`) llevan solo `aria-label`, porque no admiten ese papel. El nombre ("Lista de coches destacados") es distinto del título de la sección. | El lector de pantalla anuncia la zona y se puede llegar a ella con el tabulador para moverla con las flechas. Con el mismo nombre que el título, el lector lo diría dos veces. |
| Movimiento reducido | Con `prefers-reduced-motion`, los botones mueven la fila de golpe (`behavior: 'auto'`) en vez de con animación. | Igual que el resto de animaciones de la web. |
| **Fila de marcas** | En móvil y tablet, una sola fila deslizable con el mismo desvanecido. Se mantienen la `<ul>` y su `aria-label`. | Las 10 marcas en varias filas ocupaban media pantalla. |
| **Pie en acordeón** (las 11 páginas) | En el móvil se ven siempre la llamada a alquilar, el logo, los botones "Llamar" y "Cómo llegar", las redes en fila, los enlaces legales y la línea del proyecto académico. Explora, Visítanos, Horario y Contacto se pliegan: cada título lleva dentro un `<button>` con `aria-expanded` y `aria-controls`, y una flecha que gira. Desde tablet todo se ve abierto, como antes. | El pie medía 1,6 pantallas en el móvil y ahora cabe en una. La frase de presentación del pie se oculta en el móvil porque repite la de la portada. |
| **Plegables** (`NoctuaPlegable` en `js/main.js`, CSS apartado 19) | Un solo módulo para el pie, la ficha técnica, el equipamiento y los textos legales. Abre con `slideDown` y cierra con `slideUp` de jQuery, según `aria-expanded`. | Usar los dos por separado, y no `slideToggle`, hace que el estado lo decida siempre `aria-expanded` y que la flecha, lo que anuncia el lector y lo que se ve no se contradigan nunca. |
| Paneles cerrados solo con JavaScript | El CSS los oculta solo si existe la clase `.js` en `<html>`. | Sin JavaScript no se podrían abrir, así que se ven abiertos. |
| `display: block !important` desde tablet | En los paneles del pie y de los textos legales (y `grid` o `flex` en la ficha, desde 992 px). | `slideUp` deja escrito `display: none` en el propio elemento: si se cierra en el móvil y luego se gira la tableta, el contenido seguiría oculto. |
| **Catálogo** | El buscador se ve en el móvil encima de los resultados (es una copia del del panel; las dos cajas se mantienen sincronizadas). El botón "Filtros (n)" queda pegado abajo (`position: sticky`). Tarjeta compacta en horizontal (foto a la izquierda, dos datos) para ver unas 2,5 por pantalla. Paginación "Ver 6 más (quedan 14)", que vuelve a empezar al filtrar o buscar; el contador `role="status"` sigue diciendo el total. En tablet, 2 columnas. En escritorio se ven todos los coches, como antes. | Con 20 coches en una columna, el catálogo medía 14 pantallas. Buscar es lo más rápido en el móvil, así que no debía quedar escondido dentro del panel de filtros. |
| **Ficha de coche** | "Por qué nos gusta" mantiene su relato, más compacto. La ficha técnica muestra 6 datos principales (motor, potencia, par, 0-100 km/h, velocidad máxima y cambio) y el botón "Ver la ficha técnica completa"; el equipamiento muestra 3 y "Ver todo el equipamiento". En el móvil, las miniaturas de la galería se ocultan (la foto principal sigue). | Los datos secundarios siguen ahí, a un toque. Desde 992 px se ve todo abierto, como antes. |
| **Barra fija "Alquilar"** en la ficha (solo móvil y tablet) | Abajo, con el nombre corto, el precio por día y un botón que lleva a `#reserva`. Aparece cuando se pasan los botones de la cabecera de la ficha y se esconde cuando se ve el formulario o el pie. Un `IntersectionObserver` vigila el formulario y el pie; la posición de los botones se mira en cada scroll (una vez por fotograma), porque si la página salta de golpe por encima de ellos (al volver atrás o con un ancla) el observador no avisa: lo descubrieron las pruebas. Deja sitio a la barra de inicio del iPhone con `env(safe-area-inset-bottom)`. | El botón para alquilar queda siempre a mano sin tapar nunca los campos del formulario, su botón de envío ni el pie. |
| **Novedades** | En el móvil, la primera noticia se ve grande y las demás como filas compactas (foto pequeña, categoría, fecha y título; sin el resumen). En escritorio, el reparto de columnas se calcula según el número de noticias para que la última fila nunca quede con una tarjeta sola (con 7: 2 + 2 + 3). | La página medía 7 pantallas en el móvil y ahora 3,5. |
| **Nosotros** | El equipo en carrusel; las cifras siguen en rejilla de 2 × 2; la foto de la historia, más apaisada en el móvil (2:1). | Menos alto sin quitar nada. |
| **Aviso legal y Privacidad** | En el móvil, cada apartado es un acordeón: se ven los títulos de un vistazo y se abre el que interesa. Lo monta `js/main.js`: envuelve los párrafos de cada apartado en un `<div>` y pone dentro del `<h2>` un botón con el mismo texto. Si la dirección apunta a un apartado (por ejemplo `privacidad.html#cookies`), se abre solo. | Se eligió el acordeón y no un índice porque reutiliza el mismo módulo que el pie (menos código que defender) y no hay que tocar los textos legales ya revisados. |
| **Espacios** | Las variables `--espacio-seccion`, `--aire-encabezado` y `--aire-encabezado-abajo` son ahora mobile-first, con `clamp()`, y recuperan sus valores de siempre desde 992 px. La portada mide `100svh` menos 3rem en el móvil (desde diciembre de 2026, la pantalla entera: ver el apartado 1, "Portada a toda la pantalla también en el móvil"). | Menos aire vertical en pantallas pequeñas sin cambiar el escritorio. |
| **Botón "Volver arriba"** (CSS apartado 20, `js/main.js` apartado 10) | Solo en móvil y tablet. Aparece tras bajar dos pantallas; 44 × 44 px con `aria-label`. Al pulsarlo, el foco pasa al logo. En la ficha se coloca encima de la barra "Alquilar". | Las páginas largas se recorren mejor. Oculto lleva `visibility: hidden`, así que tampoco se alcanza con el tabulador. |
| Espacio que no se parte entre número y "km" (` `) | En `js/datos.js` y `js/coche.js`. | En las tarjetas estrechas, "km" se quedaba solo en otra línea. Es el único cambio que también se nota en escritorio (las tarjetas de 18 500 y 21 300 km). |
| `viewport-fit=cover` | Desde diciembre de 2026, en la etiqueta `viewport` de las 12 páginas y de la guía de estilo, con los márgenes de la muesca resueltos (ver el apartado 1, "`viewport-fit=cover` en las 12 páginas y en la guía de estilo"). | En esta fase no se puso, porque metía el contenido bajo la muesca del iPhone en horizontal. Se añadió después: sin él, `env(safe-area-inset-bottom)` valía 0 (la barra "Alquilar", "Volver arriba" y el pie no dejaban sitio a la barra de inicio) y, en Safari 26, quedaba un hueco claro bajo la portada. |
| Se descartó la cabecera que se esconde al bajar | | Era opcional. Con el botón "Volver arriba" y la barra de la ficha ya hay dos elementos que aparecen y desaparecen; un tercero distraería. |

### Altura de las páginas a 360 px (en pantallas de 780 px)

| Página | Antes | Después | Objetivo |
|---|---|---|---|
| Inicio | 8,9 | 5,0 | ≤ 5 |
| Catálogo | 14,3 | 3,4 | ≤ 6 |
| Ficha (Porsche 911 GT3) | 12,6 | 9,0 | ≤ 9 |
| Novedades | 7,0 | 3,5 | ≤ 4 |
| Noticia | 6,1 | 4,3 | |
| Nosotros | 6,3 | 4,2 | |
| Contacto | 4,5 | 3,8 | |
| Comparador | 4,4 | 3,7 | |
| Aviso legal | 5,5 | 2,4 | |
| Privacidad | 5,6 | 2,5 | |
| Pie (en todas) | 1,63 | 0,98 | ≤ 1 |

En el escritorio (1440 y 1024 px) las páginas se compararon píxel a píxel con capturas de antes del cambio: son
idénticas salvo Novedades (la última fila ya no queda con una tarjeta sola) y las dos tarjetas con kilómetros
del catálogo y de una ficha ("km" ya no se parte).

### Pruebas

- **Matriz completa:** las 11 páginas (y una segunda ficha) en Chrome, Edge, Firefox y WebKit (el motor de
  Safari), con doble clic (`file://`) y con servidor local, a 360, 390, 768, 820, 1024 y 1440 px: 722
  comprobaciones por navegador y forma de abrir, todas correctas. En cada página se comprueba que no hay
  errores en la consola, ni scroll horizontal, ni fotos rotas, ni `id` repetidos, ni `aria-controls` que apunte
  a algo que no existe; que cada carrusel solo tiene botones cuando se puede deslizar (nunca en escritorio),
  que "Anterior" empieza desactivado y que "Siguiente" lo mueve y cambia el indicador a "2 / n"; que el pie se
  pliega solo por debajo de 768 px y se abre con su botón (`aria-expanded="true"`); lo mismo con los apartados
  legales; y que "Volver arriba" aparece tras dos pantallas, sube al principio y deja el foco en el logo, y en
  la ficha no tapa la barra "Alquilar".
- **Catálogo y ficha:** sus pruebas propias (filtros con búsqueda y "Ver más", contador, barra fija, plegables,
  formulario de alquiler con sus 8 campos obligatorios) pasan en Chrome, Firefox y WebKit, con los dos modos.
- **HTML:** las 11 páginas y el HTML que crea jQuery (a 360 y 1440 px) se revisaron con un validador local
  (html-validate): sin errores de estructura. **Pendiente antes de entregar:** pasar de nuevo el validador del
  W3C (https://validator.w3.org/nu/), como en la fase 9, porque en este equipo no se pudo ejecutar sin conexión.
- **Error encontrado y corregido:** si la página saltaba de golpe por encima de los botones de la ficha, la
  barra "Alquilar" no aparecía (ver la tabla).

## 6 duodecies. Pruebas de los clásicos japoneses

- **Cómo:** se repitieron todas las pruebas automáticas (catálogo, ficha, comparador, Novedades y noticia, y
  Contacto) en Chrome, Edge, Firefox y WebKit, con doble clic (`file://`) y con servidor local, adaptadas a 26
  coches y 9 noticias y al alquiler por días; la carga de las 11 páginas a 360, 768, 1024 y 1440 px en los
  cuatro navegadores; el validador del W3C (los archivos y el HTML después del JavaScript), la auditoría de
  accesibilidad con axe-core y una revisión a ojo del inicio, el catálogo, la ficha del R34 y la noticia.
- **Qué se comprobó (todo correcto):** el catálogo muestra 26 coches; la pastilla "Clásico" deja los 6 japoneses
  ("6 de 26 coches"), la dirección lo guarda (`?estado=Cl%C3%A1sico`) y, al revés, esa dirección marca la
  pastilla; las tarjetas dicen "Clásico, 38 400 km". Hasta 200 000 € salen 13 coches y el más barato es ahora el
  300ZX. Las cinco marcas nuevas del inicio abren el catálogo filtrado (Nissan da el R34 y el 300ZX). Las 26
  fichas cargan; la del R34 muestra "Nissan · Clásico · Deportivo", tres colores y, como coches parecidos, otros
  tres clásicos. El comparador tiene 26 coches en 15 grupos y el rival propuesto para el 911 GT3 sigue siendo el
  R8. Novedades tiene 9 noticias y la nueva es la primera. El formulario de alquiler pide 8 campos, rechaza una
  recogida pasada y una devolución a más de 30 días, y calcula el total en vivo (3 días × precio por día). En
  Contacto, el motivo "Alquilar un coche" sin coche da "Elige el coche que quieres alquilar.". Validador del
  W3C: 0 errores. axe-core: 0 problemas. Sin errores en la consola.

## 6 terdecies. Pruebas de la tanda de diciembre de 2026 (opiniones, línea temporal, Servicios y favoritos)

- **Cómo:** pruebas automáticas con Playwright en Chromium (motor de Chrome y Edge), Firefox y WebKit (motor de
  Safari), cada una con doble clic (`file://`) y con servidor local (`http://`), al terminar cada bloque y otra vez
  al final; capturas a 360, 768, 1024 y 1440 px revisadas a ojo; validador html-validate sobre los archivos y
  sobre el HTML ya montado por jQuery.
- **Opiniones:** media "4,6" (55 estrellas ÷ 12 opiniones = 4,58), barras 8/3/1/0/0, filtros (Compra 5,
  Alquiler 4, Taller 3, Todas 12), contador, enlaces a los coches, tres destacadas en el inicio y estrellas ya
  encendidas con "reducir movimiento".
- **Línea temporal:** 7 hitos con su `datetime`; la línea casi vacía al cargar, a medias en mitad de la sección
  (4 hitos encendidos) y completa al pasarla; el carril va de punto a punto (menos de 2 px de error); con
  "reducir movimiento", entera desde el principio.
- **Servicios:** el caso a mano del 911 GT3 (3879 €/mes, total 281 720 €), el plazo con las flechas del teclado,
  el RX-7 sin entrada a 96 meses comparado con un cálculo aparte y un `?coche=` falso ignorado. Matrículas
  válidas (`1234 BCD`, `1234-bcd`, `1234BCD`) e inválidas (`1234 ABC`, `1234 BCQ`, `123 BCD`, `1234 BÑD`,
  `12345 BCD`); NOCTUA10 aplicado, PROMO5 rechazado y sin código, sin descuento.
- **Favoritos:** el corazón no abre la ficha; `aria-pressed` y `aria-label` cambian; se guarda
  `["porsche-911-gt3"]`; el contador dice "Favoritos: 1 coche" y "3 coches"; siguen al recargar, al cambiar de
  página y al cerrar el navegador y volver a abrirlo (Chromium, Firefox y WebKit, también con `file://`);
  "Solo favoritos" con la marca, con la búsqueda, en la dirección, con "Ver más" (8 favoritos a 360 px: 6 y
  "Ver 2 más") y con "Borrar filtros"; quitar uno con el filtro puesto lo saca de la lista y lleva el foco al
  contador; aviso cuando no hay ninguno; ids inexistentes y repetidos limpiados; un valor roto cuenta como
  lista vacía; otra pestaña se actualiza sola; con `localStorage` bloqueado no hay corazones ni filtro, se ven
  los 26 coches y no hay errores; con "reducir movimiento", sin latido.
- **Cabecera:** el menú en una fila de 992 a 1440 px, con el corazón de 44 × 44 px junto al botón de alquilar
  (solo con la llave de 992 a 1199 px). Con el teclado, en Chrome y Firefox: tras "Contacto" van el corazón y
  "Alquilar un coche", con el foco visible; Intro en el corazón abre el catálogo con "Solo favoritos"; en el
  menú móvil se llega a "Favoritos" y Escape lo cierra. Tab pasa del enlace de cada tarjeta a su corazón, y
  Espacio lo marca.
- **Prueba final:** las 12 páginas (y el catálogo con `?favoritos=1`) a 360, 768, 1024 y 1440 px, en los tres
  navegadores y los dos modos (312 cargas), bajando hasta el final para que carguen las fotos diferidas: sin
  errores en la consola, sin scroll horizontal, sin fotos rotas, con la línea "Proyecto académico – Ingeniería
  Web I, UAX" en el pie y el contador correcto. Las pruebas de cada bloque se repitieron al final: todo correcto.
- **HTML:** los 12 archivos y la guía de estilo, sin errores (html-validate); el HTML montado por jQuery en 6
  páginas, también.
- **Errores encontrados y corregidos:** el enlace de la tarjeta de reseña iba detrás del `figcaption` (HTML no
  válido) y, en Firefox, la ficha fallaba si los coches ya estaban cargados al empezar `coche.js` (ver la tabla
  del apartado 1). En WebKit con `file://`, una pestaña que ha cambiado de página no recibe el evento `storage`:
  se añadió el plan B de `visibilitychange`.
- **Pendiente de comprobar a mano:** el validador del W3C (https://validator.w3.org/nu/) y Safari en un Mac o
  un iPhone: que el corazón guarda y el contador cambia con doble clic y con servidor; que Tab llega al corazón
  de la cabecera con Opción + Tab (Safari se salta los enlaces con Tab salvo que se active "Resaltar cada
  elemento con Tab"); que al volver a otra pestaña se actualiza; la burbuja del número sobre la foto del
  inicio, y el menú móvil, que en pantallas de menos de unos 860 px de alto se desplaza (ya lo hacía con 7
  enlaces en pantallas de 780 px).

## 6 quattuordecies. Pruebas de las fotos de una sola sesión (diciembre de 2026)

- **Cómo:** pruebas automáticas con Playwright en Chromium, Firefox y WebKit, con doble clic (`file://`) y con
  servidor local (`http://`), a 360, 768, 1024 y 1440 px: las 23 fichas, las 9 noticias, el catálogo, el
  comparador y la portada (840 cargas), bajando hasta el final de cada página. En cada carga: errores de la
  consola, peticiones fallidas o con error (404), fotos cargadas con ancho 0, que existe el archivo de cada
  `src` y `srcset` (4072 referencias por navegador) y scroll horizontal. Capturas revisadas a ojo de la ficha
  del Taycan, de la historia del Ferrari Roma a 360 y 1440 px, de la noticia de los clásicos y del menú a 1040 px.
- **Qué se comprobó (todo correcto):** ninguna foto rota ni ningún 404, sin errores en la consola y sin scroll
  horizontal. En las 23 fichas no queda nada del selector de color; el crédito dice el autor y el banco de la
  primera foto ("Foto: Mike Bird en Pexels"); hay una miniatura por foto; la historia no repite ninguna foto y
  solo el Roma, el Artura y el MC20 tienen un capítulo sin foto, a una columna. Las 9 noticias dicen "en
  Unsplash". El catálogo dice "23 coches", tiene 13 marcas y "Clásico" deja 3 ("3 de 23 coches"); el
  comparador tiene 23 coches en 13 grupos y el 911 GT3 sigue proponiendo el R8; el R34 recomienda el Supra, el
  RX-7 y el 911 GT3. El Taycan sale como "Porsche · Nuevo · Familiar", con 3 fotos, 219 500 € y 900 € al día.
- **Favoritos:** con `["honda-nsx-na1","porsche-911-gt3","nissan-300zx-twin-turbo","porsche-911-gt3",
  "mitsubishi-lancer-evolution-vi"]` guardado, el catálogo con "Solo favoritos" enseña 1 coche, el número de la
  cabecera solo llega a pintar "1" (nunca 3 ni 5) y queda guardado `["porsche-911-gt3"]`. Con solo
  `["honda-nsx-na1"]`, la ficha del RX-7 dice "Favoritos: ningún coche" y la clave se borra. Sin errores, en los
  tres navegadores y los dos modos.
- **Menú:** una fila de 992 a 1440 px en los tres navegadores; la llave sola hasta 1039 px y el texto desde
  1040 px (ver la tabla del apartado 1).
- **HTML:** html-validate da los mismos avisos que antes de los cambios en las 7 páginas tocadas (los teléfonos
  con espacios normales y los estilos en línea de la guía), ninguno nuevo.
- **Incidencias de la prueba:** con los tres navegadores a la vez, el servidor local de Python rechazó algunas
  conexiones (2 cargas de 840) y Chromium canceló una foto en `file://`; las tres se repitieron por separado
  tres veces cada una, sin ningún error.
- **Pendiente de revisar a mano:** Safari en un Mac o un iPhone, y el validador del W3C.

## 6 quindecies. Pruebas del mapa del barrio y de los retoques de texto (diciembre de 2026)

- **Cómo:** pruebas automáticas con Playwright en Chromium, Firefox y WebKit, con doble clic (`file://`) y con
  servidor local (`http://`), a 360, 768, 1024 y 1440 px (990 comprobaciones en Contacto), capturas revisadas a
  ojo en los tres navegadores y una carga sin JavaScript.
- **Mapa (todo correcto en las 24 combinaciones):** 420, 470 y 520 px de alto; Noctua en el centro al abrir, con
  las dos estaciones con ruta a la vista; "+" multiplica el zoom por 1,5 sin mover el centro; "−" llega al zoom
  mínimo (el dibujo llena el marco); el arrastre con el ratón mueve el mapa exactamente lo que se mueve el ratón;
  "Centrar en Noctua" vuelve al principio; con el foco en el mapa, cada flecha mueve 90 px sin desplazar la
  página, y "+" y "−" acercan y alejan; los botones de dirección mueven el mapa; cada botón de la leyenda cambia
  su `aria-pressed` y oculta y vuelve a mostrar su capa; la tarjeta de Noctua trae dirección, horario y el enlace
  a OpenStreetMap, recibe el foco y se cierra con Escape (el foco vuelve al blip); las de Velázquez ("Línea 4")
  y Príncipe de Vergara ("Líneas 2 y 9") dicen "3 minutos andando" y marcan su blip con `aria-expanded`; un
  puntero táctil no arrastra el mapa (`touch-action: auto`: el dedo mueve la página).
- **Sin peticiones:** ninguna petición a otro servidor al cargar la página, y ninguna nueva al usar el mapa
  (zoom, arrastre, leyenda y tarjetas). Sin errores en la consola y sin scroll horizontal.
- **Movimiento reducido:** en los tres navegadores, sin transición (el zoom es inmediato) y el anillo de
  Noctua no late.
- **Sin JavaScript:** se ve el mapa fijo, centrado en Noctua, con la ruta y blips sencillos; no hay botones ni
  escala (no servirían).
- **Enlace "Cómo llegar":** abre las indicaciones de OpenStreetMap con el destino ya escrito ("47, Calle de
  Jorge Juan, … 28001").
- **Resto de la web:** las 12 páginas (la ficha del Ferrari Roma y una noticia incluidas) a 360, 768, 1024 y
  1440 px, en los tres navegadores y los dos modos (288 cargas), bajando hasta el final: sin errores, sin
  peticiones fallidas ni 404 y sin scroll horizontal. La ficha del Roma tiene la descripción "Ferrari Roma. Un
  cupé…", el capítulo "Dulce vida a la italiana" y ninguna "coupé" ni "dolce vita".
- **HTML:** html-validate da en `contacto.html` los mismos avisos que antes (los teléfonos con espacios
  normales) y en la guía de estilo, solo estilos en línea, como antes (15 en vez de 8, por las seis muestras de
  color del mapa, escritas igual que las de la paleta); el HTML montado por jQuery, con una
  tarjeta abierta, no tiene ningún error (solo los avisos de estilo de siempre y los `transform` que pone el JS).
- **axe-core:** en Contacto y en la guía de estilo, en los tres navegadores, ningún fallo de la regla
  "label-content-name-mismatch" ni de ninguna otra en los blips. El nombre accesible de cada blip de metro es
  "Metro Velázquez, línea 4", "Metro Príncipe de Vergara, líneas 2 y 9", etc., sin `aria-label`.
- **Pendiente de revisar a mano:** Safari en un iPhone (el dedo debe mover la página, no el mapa; desde diciembre
  de 2026 es al revés: ver el apartado 6 sexdecies) y un lector
  de pantalla real con la tarjeta de los blips.

## 6 sexdecies. Pruebas de los fundadores, del iPhone y del mapa táctil (diciembre de 2026)

### Bloque 1: los fundadores

- **Cómo:** prueba automática con Playwright de `nosotros.html` en Chromium, Firefox y WebKit, con doble clic
  (`file://`) y con servidor local (`http://`), a 360, 768, 1024 y 1440 px (396 comprobaciones), y capturas del
  equipo y de la línea temporal revisadas a ojo.
- **Qué se comprobó (todo correcto):** seis tarjetas en este orden: Alejandro Huerta (AH), Fernando Fernández
  (FF), Lucía Ferrer, Diego Sanz, Álvaro Méndez y Marta Ortiz, con sus cargos nuevos; ningún "tres amigos" ni
  "cofundadora" en la página; los textos nuevos de 2012, 2016, 2017 y 2021, y siguen "150 puntos", "veinte
  coches" y "más de 1350 coches". A 1024 y 1440 px, dos filas de tres tarjetas y sin controles de carrusel. A
  360 y 768 px, una sola fila deslizable: el indicador empieza en "1 / n", "Anterior" empieza desactivado,
  "Siguiente" lo lleva a "2 / n" y, al final, se desactiva. Sin errores en la consola y sin scroll horizontal.
- **Búsqueda en todo el proyecto** de "cofundad", "fundador", "tres amigos" y los nombres del equipo (HTML, JSON,
  JS, `LEEME.txt`, `README.md`, la guía de estilo y este registro): se corrigieron este registro y un comentario
  de `nosotros.html`. Las noticias las siguen firmando las mismas cuatro personas. Las cinco reseñas que nombran a
  alguien del equipo (Marta, Diego dos veces, Álvaro y Lucía) son de 2025 y 2026 y hablan de su trabajo, sin
  llamarlos fundadores, así que encajan y no se tocaron. No cambió ningún JSON.
- **HTML:** html-validate da en `nosotros.html` los mismos 9 avisos que antes del cambio (los teléfonos con
  espacios normales y el formulario del filtro de opiniones, que no tiene botón de enviar).

### Bloque 2: Safari en el iPhone (barra de estado y alto de la portada)

- **Cómo:** no hay un iPhone a mano, así que se probó con Playwright en WebKit (el motor de Safari) con la
  emulación del iPhone 13 (`devices['iPhone 13']`: 390 × 664 px, pantalla táctil), con doble clic y con servidor
  (112 comprobaciones). La emulación no reproduce las barras de Safari 26 ni la muesca: comprueba el HTML, el CSS
  y el JavaScript, pero el color real de la barra de estado solo se puede ver en un iPhone (ver "Pendiente").
- **Franja de la barra de estado (todo correcto):** existe en las 12 páginas; es `position: fixed`, arriba del
  todo, a todo el ancho y de 12 px de alto; tiene `visibility: hidden`, `pointer-events: none` y
  `aria-hidden="true"`, y un toque arriba del todo llega a la cabecera, no a ella. En el inicio es tinta
  (`rgb(18, 20, 26)`) al cargar, blanca al bajar (la cabecera se vuelve sólida), tinta con el menú abierto, blanca
  al cerrarlo y tinta otra vez al volver arriba. En cada cambio, el `theme-color` pasa a `#12141Afe` y vuelve a
  `#12141A` (y al bajar más, sin cambiar de color, no se toca). En las otras 11 páginas es blanca al cargar y al
  bajar, sin tocar el `theme-color`. Sin JavaScript, tinta en el inicio y blanca en el catálogo.
- **Portada (todo correcto):** con el iPhone 13, mide lo mismo que la ventana (664 px) y acaba justo abajo, sin
  hueco; el titular empieza por debajo de la cabecera y los botones terminan 28 px por encima del borde (el
  relleno de abajo). En la emulación `100lvh`, `100svh` y `100vh` miden lo mismo; en el iPhone, el relleno será
  mayor (barra de inicio y barras de Safari).
- **Muesca en horizontal (simulada):** Playwright no simula la muesca (`env()` vale 0), así que se sirvió el CSS
  con los valores del iPhone 13 en horizontal (47 px a cada lado y 21 abajo), en WebKit (iPhone 13 en horizontal)
  y en Chromium (844 × 390), en el inicio, el catálogo, una ficha, Nosotros, Contacto, Servicios y Privacidad.
  Ningún texto, enlace, botón ni campo queda a menos de 47 px de los lados; las filas deslizables empiezan su
  primera tarjeta a 47 px; los enlaces del menú abierto y los controles del panel de filtros, también. Sin scroll
  horizontal. Dos botones tienen un margen negativo a propósito (la hamburguesa y la X del panel de filtros, de
  Bootstrap): su caja transparente entra 8 px en ese margen, pero su dibujo queda fuera; se comprobó el dibujo.
- **En el ordenador no cambia nada:** capturas de la versión anterior (la de git) y de la nueva, con la fuente y
  las fotos ya cargadas y sin animaciones. Catálogo, ficha, Contacto y Novedades a 360, 768, 1024 y 1440 px, y el
  inicio a 1024 y 1440 px (en el móvil y la tablet la portada cambia a propósito), arriba del todo y tras bajar
  260 px: 108 comparaciones. En Firefox y WebKit, las 36 de cada uno son idénticas píxel a píxel. En Chromium, 12
  de 18 son idénticas y 6 se diferencian en unos pocos píxeles dentro de las fotos o en el borde suavizado de una
  miniatura (como mucho 25 niveles de 255 en un punto de 3 × 6 px, y 6 o menos en el resto): es el ruido de
  decodificar las fotos, que sale también al cargar dos veces el catálogo de antes. Para descartarlo, en esos 6
  casos se compararon todos los elementos de la página (de 257 a 830): misma posición, tamaño, colores, relleno
  y márgenes que antes. La primera vez, esta prueba se quedó colgada: esperaba a que se decodificaran todas las
  fotos, y una foto diferida y oculta (en un carrusel) no se descarga nunca. Ahora cada espera tiene un máximo
  de 2 s, y se pasa un navegador cada vez.
- **HTML:** html-validate da en los 12 archivos y en la guía de estilo exactamente los mismos avisos que antes de
  los tres bloques (teléfonos con espacios normales, formularios de filtro sin botón de enviar, el `role="region"`
  de los carruseles y los estilos en línea de la guía); ninguno nuevo.
- **axe-core** (todas las reglas) en el inicio, Nosotros y Contacto, a 360 y 1440 px, en Chromium y WebKit: ninguna
  infracción, igual que antes.
- **Pendiente de comprobar en un iPhone de verdad** (iOS 26, Safari): ver la lista de abajo, "Qué mirar en el
  iPhone".

### Bloque 3: mover el mapa con el dedo

- **Cómo:** prueba automática en Chromium y WebKit con pantalla táctil (`hasTouch: true`), con doble clic y con
  servidor, en un móvil de 360 × 780 px y en la emulación del Pixel 7 (Chromium) y del iPhone 13 (WebKit): 149
  comprobaciones, todas correctas. En Chromium se usaron toques reales a través del protocolo de DevTools
  (`Input.dispatchTouchEvent`), así que el navegador aplica `touch-action` y se ve si la página se desplaza; en
  WebKit (sin ese protocolo), `PointerEvent` con `pointerType: 'touch'` y toques con `page.touchscreen.tap`.
- **Qué se comprobó:** `touch-action: none` en el visor y en los blips, y no en los botones del mapa. A 360 × 780,
  con el mapa en el centro, quedan 360 px de pantalla fuera de él. Un dedo arrastra el mapa justo lo que se
  mueve (70 y 50 px) y la página no se desplaza; un arrastre fuera del mapa sí la desplaza. Un pellizco de 80 a
  140 px multiplica el zoom por 1,75, y el punto que había entre los dedos sigue entre ellos (menos de 2 m de
  diferencia en Chromium y de 0,5 m en WebKit); el pellizco no desplaza la página. Abriendo mucho los dedos, el
  zoom se queda en el máximo (4 px por metro) y "+" se desactiva; cerrándolos, en el mínimo (el dibujo llena el
  marco), "−" se desactiva y el mapa no se sale del marco. Un toque en el blip de Noctua abre su tarjeta, uno en
  Velázquez abre la de Velázquez y un toque en el mapa la cierra; un toque con 2 o 3 px de temblor sigue siendo
  un toque; un arrastre que empieza en un blip mueve el mapa y no abre la tarjeta. Si se levanta un dedo durante
  el pellizco, el otro sigue arrastrando; un tercer dedo no hace nada. Sin errores en la consola ni scroll
  horizontal.
- **Ratón (Chromium, Firefox y WebKit):** un arrastre que empieza en un blip mueve el mapa y no abre la tarjeta;
  un clic en el blip la abre y un clic en el mapa la cierra.
- **La prueba del mapa de siempre** (apartado 6 quindecies), con su parte táctil cambiada (ahora el dedo debe
  mover el mapa y `touch-action` debe ser `none`): 1086 comprobaciones en los tres navegadores, los dos modos y
  los cuatro anchos, todas correctas. Teclado, botones, leyenda, tarjetas, escala y movimiento reducido, igual
  que antes.
- **axe-core** en Contacto y en la guía de estilo, en los tres navegadores: ningún fallo en los blips ni de
  "label-content-name-mismatch".

### Prueba final

- **Las 12 páginas** (la ficha del Ferrari Roma y una noticia incluidas) a 360, 768, 1024 y 1440 px, en Chromium,
  Firefox y WebKit y con los dos modos (doble clic y servidor): 288 cargas, bajando hasta el final para que
  carguen las fotos diferidas. Ninguna con errores en la consola, peticiones fallidas o 404, scroll horizontal
  ni fotos rotas (fotos que terminan de cargar con ancho 0, comprobación nueva).
- **html-validate** en los 12 archivos y en la guía de estilo: los mismos avisos que antes, ninguno nuevo (ver el
  bloque 2).
- **Saltos de línea:** `css/estilos.css` estaba en CRLF en la copia de trabajo; se pasó a LF, como el resto de
  archivos modificados.

### Qué mirar en el iPhone

Con un iPhone con iOS 26 y Safari, abriendo la web publicada en GitHub Pages (y, si se puede, también el ZIP):

1. **Inicio, arriba del todo:** la barra de la hora y la batería sale en tinta (casi negra), a juego con la parte
   de arriba de la foto, con la hora en blanco.
2. **Al bajar un poco** (la cabecera se vuelve blanca): la barra se vuelve clara, con la hora en negro. **Al
   volver arriba,** otra vez tinta. **Con el menú abierto,** tinta.
3. **Otras páginas** (Catálogo, Contacto…): la barra es clara desde el principio.
4. **Portada:** la foto llega hasta abajo del todo, también detrás de la barra flotante de Safari; no hay ninguna
   franja clara abajo. El texto y los dos botones se ven enteros por encima de la barra al cargar la página. Al
   bajar, la página no da ningún salto.
5. **En horizontal:** el logo, los textos, los botones, el menú abierto y el panel de filtros del catálogo no
   quedan debajo de la muesca; la foto de la portada sí llega a los bordes.
6. **Mapa de Contacto:** con un dedo se arrastra; con dos se acerca y se aleja, y el zoom se centra entre los
   dedos; mientras el dedo está sobre el mapa la página no se mueve; tocando fuera del mapa la página se desplaza
   como siempre. Un toque en un blip abre su tarjeta y un toque en el mapa la cierra.
7. **Barra "Alquilar" de una ficha y botón "Volver arriba":** quedan por encima de la barra de inicio, sin
   tocarla.

Si la barra de estado siguiera clara en el inicio, lo siguiente que habría que probar es que la franja sea visible
(`visibility: visible`) pero quede debajo de la portada (`z-index: -1`): así seguiría sin verse.

## 6 septendecies. Pruebas de los últimos retoques del iPhone (diciembre de 2026)

### Resultado en un iPhone 13 de verdad (versión anterior, con la franja)

Probado en un iPhone 13 con iOS 26 y Safari, con la versión del apartado 6 sexdecies:

- **Mapa de Contacto:** funciona perfectamente con el dedo (arrastrar, pellizcar y tocar los blips). No se tocó.
- **Barra de estado:** sale clara en todas las páginas, también sobre la portada: la franja invisible no la
  cambió. Se decidió dejarla clara y quitar la franja (ver el apartado 1, "Barra de estado del iPhone clara en
  todas las páginas").
- **Portada:** no llegaba hasta abajo. Terminaba justo donde empieza la barra flotante de Safari (atrás, dirección
  y pestañas), y por detrás de la barra, y por debajo, se veía el fondo claro y el principio de "Pocos coches…".
  Es decir, en Safari 26 `100lvh` mide lo mismo que `100svh` y `100dvh`, y el `100lvh - 100svh` del relleno valía
  0. El titular y los botones sí se veían enteros por encima de la barra.
- **Menú móvil:** si no cabe en la pantalla y se desliza, los enlaces pasaban por debajo del logo, que es
  transparente, y se veían cruzados con él.
- **Cabecera blanca:** al hacer scroll se transparentaba lo que pasaba por debajo (blanco al 90 % con desenfoque).

### Pruebas de los cambios

- **Cómo:** Playwright (Chromium, Firefox y WebKit), con doble clic (`file://`) y con servidor local
  (`python -m http.server`). La versión anterior se sacó de git a otra carpeta y se sirvió aparte para comparar.
- **Portada en el ordenador, la tablet y el móvil (todo correcto):** a 360 × 780, 768 × 1024, 1024 × 768 y
  1440 × 900, en los tres navegadores y los dos modos (48 casos), la portada mide lo mismo que antes (lo mismo que la
  ventana), el relleno de abajo es el mismo (28, 35,2, 41,6 y 52 px) y los dos botones están en el mismo sitio,
  enteros dentro de la pantalla. `--alto-pantalla` no existe en ninguno.
- **Portada con el iPhone 13 (WebKit, `devices['iPhone 13']`, 390 × 664 px):** el WebKit de Playwright no es el de
  iOS (`-webkit-touch-callout` no existe) y no tiene la barra flotante, así que sin más la portada mide 664 px,
  como antes, con los botones a 28 px del borde. Para probar el caso del iPhone se simuló de dos maneras:
  - poniendo a mano `--alto-pantalla: 844px` (el alto de la pantalla del iPhone 13): la portada pasa a medir 844 px,
    el relleno de abajo a 208 px (28 + 844 − 664) y los botones se quedan exactamente donde estaban (el de abajo
    termina a 636 px, dentro de los 664 visibles). Captura revisada: foto, titular y botones bien colocados;
  - haciendo que `CSS.supports('-webkit-touch-callout', 'none')` devuelva verdadero, como en iOS: con el iPhone 13
    en vertical, el script pone `844px`, sin errores; con el iPhone 13 en horizontal y con un iPad, no pone nada y
    la portada mide lo mismo que en la versión anterior (en horizontal, 521 px, igual que antes). Al girar la
    pantalla, la variable se quita; en Playwright, al volver a vertical, `screen` también cambia (en el iPhone no),
    así que esa vuelta solo se puede ver en el iPhone.
- **Menú abierto a 360 × 640 (todo correcto):** en el inicio y en el catálogo, en los tres navegadores y los dos
  modos, el menú no cabe y se desliza. Deslizado 120 px, los dos enlaces que quedan en la zona de la barra están
  tapados por ella (lo que hay encima en esos puntos es la cabecera, no el enlace); el fondo de la barra es tinta
  (`rgb(18, 20, 26)`) con opacidad 1, y el logo y la X siguen encima y se pueden pulsar; la X cierra el menú.
  Capturas revisadas: "Inicio" queda escondido bajo la barra y no se cruza con el logo.
- **Cabecera blanca en el catálogo (todo correcto):** bajando 900 px, a 360 y a 1440 px, el fondo es
  `rgb(255, 255, 255)` con opacidad 1 y sin `backdrop-filter`. Captura revisada: las tarjetas no se ven a través.
- **Transición en el inicio (todo correcto):** a 1440 px la opacidad del fondo pasa de 0 a 1 con valores
  intermedios (fundido de 0,4 s), igual que antes.
- **Prueba general:** las 12 páginas (la ficha del Ferrari Roma y una noticia incluidas) a 360, 768, 1024 y
  1440 px, en Chromium, Firefox y WebKit y con los dos modos: 288 cargas, bajando hasta el final para que carguen
  las fotos diferidas. Ninguna con errores en la consola, peticiones fallidas o 404, scroll horizontal ni fotos
  rotas. Cada navegador se pasó por separado, en primer plano y con tiempo máximo.
- **html-validate** en los 12 archivos y en la guía de estilo: los mismos 123 avisos que la versión anterior
  (teléfonos con espacios normales, estilos en línea de la guía y el `role="region"` de los carruseles); ninguno
  nuevo.
- **axe-core** (todas las reglas) en el inicio y en el catálogo, a 360 px (con el menú cerrado y abierto) y a
  1440 px, en los tres navegadores y los dos modos: 36 auditorías, ninguna infracción.
- **Restos de la franja:** ninguna mención a `barra-estado` ni al cambio del `theme-color` en el HTML, el CSS, el
  JavaScript, el `README.md` ni el `LEEME.txt`. Las 12 páginas tienen la cabecera del `head` igual que antes de la
  franja, salvo `viewport-fit=cover`, que se queda.

### Qué mirar en el iPhone

Con un iPhone con iOS 26 y Safari, abriendo la web publicada en GitHub Pages (y, si se puede, también el ZIP):

1. **Portada, al cargar:** la foto llega hasta el borde de abajo de la pantalla y se ve por detrás de la barra
   flotante y por debajo de ella; no asoma nada claro ni "Pocos coches…". El titular y los dos botones se ven
   enteros por encima de la barra, más o menos donde estaban. Al bajar y al volver a subir, la página no da saltos.
2. **Portada en horizontal y al girar el móvil:** en horizontal, como antes; al volver a vertical, la foto vuelve a
   llegar hasta abajo.
3. **Menú abierto en el inicio y en una página larga:** la barra del logo y la X es tinta; al deslizar el menú, los
   enlaces se esconden por debajo de ella y no se cruzan con el logo.
4. **Cabecera blanca** (catálogo, o el inicio tras bajar): al hacer scroll no se ve nada a través de ella.
5. **Barra de estado:** clara en todas las páginas, también sobre la portada (es lo que se ha decidido).

Si los botones de la portada quedaran claramente más arriba que en la versión anterior (con un hueco grande sobre la
barra), es que en el iPhone la página empieza por debajo de la hora: el script cuenta ese trozo de más. Se podría
restar, pero no tapa nada.

## 6 octodecies. Pruebas del Honda NSX recuperado (diciembre de 2026)

- **Cómo:** una prueba automática propia del NSX en Chrome, Edge, Firefox y WebKit, con doble clic (`file://`) y
  con servidor local; la carga de las 11 páginas a 360, 768, 1024 y 1440 px; el validador del W3C (el inicio y el
  HTML después del JavaScript de la ficha, la noticia, el catálogo de clásicos y el inicio, a 360 y 1440 px); la
  auditoría de accesibilidad con axe-core en esas mismas páginas, y una revisión a ojo de la ficha y de los
  recortes de las fotos.
- **Qué se comprobó (todo correcto):** el catálogo dice "24 coches" y tiene Honda en el filtro de marca; "Clásico"
  deja 4 coches con el NSX; su tarjeta dice "Honda · Clásico, 98 400 km", 274 CV y 104 900 €. Honda, en la fila
  de marcas del inicio, abre el catálogo solo con el NSX. La ficha tiene el título "Honda NSX (NA1)", el
  antetítulo "Honda · Clásico · Superdeportivo", 4 fotos sin ninguna rota, el crédito "Foto: Bradley De Melo en
  Pexels", ningún resto del selector de color, el capítulo "De Canadá a Madrid" y, como coches parecidos, los
  otros tres clásicos. El comparador tiene 24 coches en 14 grupos y propone un clásico como rival del NSX. La
  noticia se titula "Llegan a Noctua cuatro clásicos japoneses de los años noventa" y nombra el NSX y Canadá.
  Validador del W3C: 0 errores. axe-core: 0 problemas. Sin errores en la consola, sin scroll horizontal y sin
  fotos rotas en ninguna página.
- **Aviso de la prueba de carga:** cuenta como "sin mostrar" los elementos animados que no llegan a verse. Desde
  la adaptación a móvil eso es normal: las tarjetas que esconde "Ver más" en el catálogo y las de los carruseles
  que no se deslizan. Se comprobó comparando con la web publicada: salen los mismos números en todas las páginas,
  salvo una tarjeta más en el catálogo (el NSX, detrás de "Ver más").

## 6 novendecies. Pruebas del mapa de Madrid dentro de la M-30 (diciembre de 2026)

- **Cómo:** pruebas automáticas propias con Playwright en Chrome, Edge, Firefox y WebKit, con servidor local y con
  doble clic (`file://`, en Chrome y Firefox); medidas de fotogramas por segundo arrastrando y con el zoom, a 390 y
  1440 px, a todos los niveles de zoom; el validador del W3C (el archivo y el HTML después del JavaScript, a 360 y
  1440 px); axe-core a 360 y 1440 px; el validador de CSS, y una revisión a ojo de los rótulos y de la página sin
  JavaScript.
- **Funciones (todo correcto en los cuatro navegadores):** flechas y "−" del teclado; al llegar con el tabulador
  a un blip lejano, el mapa lo trae a la vista; Intro y Escape en la tarjeta; los botones Metro y Ruta de la
  leyenda; al cambiar el tamaño de la ventana, Noctua sigue en el centro; título, descripción y nombre del mapa;
  movimiento reducido; pellizco (en Chromium); si se bloquea `data/mapa-madrid.json`, se queda el mapa del barrio
  sin errores; si el mapa de Madrid llega en medio de un arrastre, nada salta.
- **Fluidez:** Chrome, Edge y Firefox, unos 60 fotogramas por segundo arrastrando y con el zoom, a 390 y 1440 px.
  WebKit en Windows (sin tarjeta gráfica), unos 30 al arrastrar a 1440 px; el mapa del barrio daba unos 35. Con la
  CPU de Chrome 4 veces más lenta (un móvil modesto) y 390 px: arrastre, de 29 a 38 (el del barrio, de 29 a 33), y
  zoom, de 19 a 34 (el del barrio, de 26 a 32).
- **Validación:** W3C HTML, 0 errores y 0 avisos; axe-core, 0 problemas; CSS, los mismos 5 errores que la web
  publicada (ver la decisión sobre `@container`). Sin errores en la consola.
- **Sin JavaScript:** se ve el mapa del barrio fijo, como antes.
- **Pendiente de mirar en un móvil de verdad:** el pellizco y el arrastre con el mapa de Madrid entero.

## 7. Herramientas utilizadas

- Editor: Visual Studio Code.
- Control de versiones: Git y GitHub; publicación con GitHub Pages.
- Pruebas automáticas: Playwright (Chromium, Firefox y WebKit, el motor de Safari) y el validador html-validate,
  instalados en una carpeta temporal fuera del proyecto: no forman parte de la web ni del ZIP.
- Asistente de IA (Claude) para planificar, proponer código y revisar; todo el código se ha revisado y entendido antes de incluirlo.

## 8. Fuentes de los datos de los coches

Los datos técnicos (potencia, par, 0-100 km/h, velocidad máxima, peso) son los oficiales aproximados de cada
fabricante para el modelo y año indicados, contrastados con prensa del motor:

- Web oficial de Porsche España (porsche.com/spain) y fichas técnicas de km77.com y motor.es.
- Porsche Taycan Turbo S Cross Turismo (diciembre de 2026; antes, Taycan Turbo S berlina): datos de la web de Porsche
  España, comprobados el 11 de diciembre de 2026 en
  https://www.porsche.com/spain/models/taycan/taycan-models/taycan-turbo-s-cross-turismo/ (modelo 2027): 952 CV
  (700 kW) con Launch Control y 775 CV (570 kW) sin él, 1110 Nm con Launch Control, 0-100 km/h en 2,5 s, 250 km/h,
  batería de 105 kWh brutos (97 kWh netos), 2325 kg de tara DIN (2400 kg según la UE) y 4 plazas (4 + 1 opcional).
  Carga en corriente continua hasta 320 kW, del 10 al 80 % en 18 minutos. Precio de partida en España: 219 441 €
  (PVP recomendado, con transporte, IVA e impuesto de matriculación), redondeado a 219 500 € como los demás. En
  la ficha se da el peso DIN.
- Los 10 coches de la ampliación usan las cifras que publicó cada fabricante al presentar el modelo (Aston
  Martin, Bentley, BMW, Porsche, Mercedes-AMG, Lamborghini, McLaren, Audi, Ferrari y Maserati).
- Revisión de la fase 9: se contrastaron la potencia, el par, el 0-100 km/h, la velocidad máxima y el peso de
  los 10 coches nuevos con los datos de cada fabricante. Todos coinciden. El peso es el dato que cada marca
  publica de forma distinta (en seco, DIN o UE), así que se comprobó aparte: Bentley Continental GT Speed
  2273 kg (5011 lb en la ficha americana), McLaren Artura 1498 kg DIN (web de McLaren; los 680 CV son los de
  2023, la versión de 2025 tiene 700), Ferrari Roma 1570 kg en orden de marcha (ficha técnica de Ferrari) y
  Maserati MC20 menos de 1500 kg homologados (web de Maserati y nota de prensa de Stellantis).
  Fuentes: https://cars.mclaren.com/gb-en/artura,
  https://www.maserati.com/se/en/models/mc20,
  https://www.media.stellantis.com/uk-en/maserati/press/maserati-mc20,
  https://corporate.ferrari.com/en/ferrari-roma-la-nuova-dolce-vita-takes-shape y
  https://www.edmunds.com/bentley/continental/2022/st-401929338/features-specs.

Clásicos japoneses: cifras de la versión japonesa (280 CV y limitador de 180 km/h), confirmadas en las fichas y
catálogos de cada fabricante o, si no los hay, en catálogos japoneses de coches de ocasión. El 0-100 km/h no
aparece en las fichas japonesas: es el que dan las bases de datos técnicas y la prensa de la época, y es
aproximado.

- Nissan Skyline GT-R V-Spec II (R34): 280 CV, 392 Nm y 1560 kg, web de patrimonio de Nissan
  (https://www.nissan-global.com/EN/HERITAGE/280_skyline_gt-r_v-spec_ii.html); 0-100 km/h en 4,9 s
  (https://www.autoevolution.com/engine/nissan-skyline-gt-r-r34-1999-26-tt-280-hp.html).
- Toyota Supra RZ (A80), desde agosto de 1997: 280 CV, 451 Nm y 1510 kg, catálogo de Toyota Japón
  (https://toyota.jp/ucar/catalog/brand-TOYOTA/car-SUPRA/199708/1000971/); 0-100 km/h en 5,1 s
  (https://www.auto-data.net/en/toyota-supra-iv-a80-3.0i-24v-turbo-280hp-3455).
- Mazda RX-7 Type RS (FD), de enero de 1999 a octubre de 2000: 280 CV, 314 Nm (32,0 kgm), 1280 kg, 4 plazas y
  cambio manual de 5 velocidades (https://221616.com/catalog/mazda/rx7/199710_200304/2500970/ y
  https://gazoo.com/catalog/maker/MAZDA/RX7/199710/2500970/); 0-100 km/h en unos 5,3 s según la prensa.
- Honda NSX (NA1), versión norteamericana (vendida como Acura NSX) con cambio manual: 270 hp SAE (274 CV),
  210 lb-ft (285 Nm) y 3010 lb (1365 kg), dossier de prensa de Acura de 1991 y ficha de Edmunds
  (https://acuranews.com/en-US/releases/1991-acura-nsx-introduction y
  https://www.edmunds.com/acura/nsx/1991/st-18968/features-specs); 0-100 km/h en 5,9 s y 270 km/h
  (https://www.auto-data.net/en/acura-nsx-i-coupe-3.0-i-v6-24v-274hp-1096). No es una unidad japonesa, así que
  no lleva el limitador de 180 km/h.

En diciembre de 2026 se quitaron de la web el Honda NSX (NA1), el Mitsubishi Lancer Evolution VI GSR y el Nissan
300ZX Twin Turbo (Z32), así que las fuentes de los dos últimos ya no se citan aquí. El NSX volvió el 13 de diciembre
con fotos de una sola sesión y con los datos de la unidad canadiense de las fotos (arriba).

Los precios de los clásicos se estimaron según lo que se pide por unidades parecidas importadas de Japón (o de Canadá, el NSX), y el
alquiler por día sigue la misma regla que en el resto del catálogo (alrededor del 4 al 7 por mil del precio,
redondeado a 50 €).

Los precios son orientativos: los de los coches nuevos parten del precio de catálogo en España, y los de
los seminuevos se han estimado según su año y kilometraje. El concesionario es ficticio.

## 9. Mapa del barrio (Contacto)

Un mapa dibujado por nosotros en "Cómo llegar", con la personalidad del mapa de un videojuego de mundo abierto
(fondo oscuro, calles claras, puntos que laten, ruta de GPS y marco de radar), pero con un diseño propio: la
paleta de Noctua, la tipografía de la web y la lechuza del logo. No se ha copiado ningún icono, tipografía ni
color de ningún juego. Va a todo el ancho del contenedor, debajo del formulario y de los datos de contacto: 420
px de alto en el móvil, 470 en tablet y 520 en escritorio.

### De dónde salen los datos

- **OpenStreetMap** (© colaboradores de OpenStreetMap, licencia ODbL 1.0). Descargados el 12 de diciembre de
  2026 con la Overpass API. La consulta está en `consultaOverpass` (`tools/generar-mapa.js`) y pide, en un
  recuadro de unos 1,7 × 2,6 km: las calles y caminos (`highway`), los parques y jardines (`leisure=park` y
  `garden`), el agua (`natural=water`), el edificio de Jorge Juan, 47, las estaciones y bocas de metro
  (`railway=station` y `subway_entrance`), sus zonas de parada (`public_transport=stop_area`) y las líneas
  (`route=subway`).
- **Plan B:** la primera vez, los servidores de Overpass estaban saturados (respondían "502" y "504"). Por eso el
  script, si Overpass no responde, pide lo mismo a la API principal de OSM (`map.json`, en 4 × 4 recuadros,
  porque cada petición admite como mucho 50 000 puntos) y las relaciones de parques y agua enteras
  (`relation/…/full.json`), y filtra el resultado igual. La descarga buena fue la de Overpass.
- **Guardados** en `tools/datos-mapa/osm-barrio-salamanca.json` (unos 980 KB, 11 662 elementos, uno por
  línea), con la fecha, la fuente y el recuadro. Con ellos el mapa se regenera sin internet. Se quitan las
  aceras y los pasos de cebra dibujados aparte (se anda por el eje de la calle), los carriles bici y las
  etiquetas que el mapa no usa.
- **Comprobado en OSM:** Calle de Jorge Juan, 47 es el edificio `way 298205548`, en la acera de los impares,
  entre Castelló y Príncipe de Vergara (40,42372, −3,68081). Al abrir las indicaciones de OpenStreetMap con esas
  coordenadas, OSM escribe como destino "47, Calle de Jorge Juan, … 28001". Velázquez es de la línea 4 y
  Príncipe de Vergara, de las líneas 2 y 9 (zonas de parada "Velázquez", "Príncipe de Vergara L2" y "L9", y las
  líneas que paran en ellas), como ya decía la web. El mapa enseña también otras cinco estaciones a menos de 900
  m andando: Goya (2 y 4), Serrano (4), Ibiza (9), Retiro (2) y Núñez de Balboa (5 y 9).

### Cómo se genera (`node tools/generar-mapa.js`)

Sin dependencias, solo Node.js. Con `--descargar`, primero vuelve a bajar los datos.

1. **Proyección.** Las coordenadas (grados) se pasan a metros con una proyección equirrectangular local:
   cuántos metros mide un grado de latitud y uno de longitud a la latitud de Noctua (fórmulas del elipsoide
   WGS 84). En 2 km, la curvatura de la Tierra no se nota. 1 unidad del SVG = 1 metro; el mapa mide 1477 ×
   2399 m, con Noctua en el centro.
2. **Recorte y simplificación.** Las líneas se recortan al recuadro (Liang-Barsky) y los polígonos también
   (Sutherland-Hodgman). Después, Douglas-Peucker quita los puntos que se separan menos de 0,8 m de la recta (una
   calle recta con 40 puntos se queda en 2) y todo se redondea al metro. En el atributo `d` de los trazados,
   cada punto se escribe relativo al anterior ("l6 33" en vez de "L1240 600"). Resultado: unos 60 KB.
3. **Manzanas.** OSM no dibuja las manzanas: son los huecos que dejan las calles. Se calculan como las caras del
   grafo de calles: cada tramo de calle es una arista; se cierra el borde del recuadro; los tramos que se cruzan
   sin compartir un punto se parten en el cruce; se quitan los callejones sin salida, y desde cada arista se
   avanza girando siempre hacia el mismo lado hasta volver al principio. Cada vuelta es una manzana (335); la
   cara de fuera gira al revés y se descarta.
4. **Calles.** Cinco tipos: las autovías (la M-30 y sus accesos, 20 m de ancho en el mapa), las grandes
   (Serrano, Velázquez, Príncipe de Vergara, Goya y Alcalá y, desde que el mapa llega a todo Madrid, las vías
   principales de OSM, como la Castellana, O'Donnell o Francisco Silvela; 15 m), las demás principales (11 m),
   las normales (7,5 m) y las peatonales (5 m). Debajo de cada
   una, un borde en tinta algo más ancho hace de acera y separa la calle de las manzanas. Las calles en túnel no
   se dibujan, y los caminos solo dentro de los parques.
5. **Rutas a pie.** Algoritmo de Dijkstra sobre todas las calles y caminos, desde el punto de Jorge Juan que
   está frente a la puerta. Para cada estación se prueba cada boca de metro y se queda la más cercana andando.
   Minutos = metros ÷ 80, redondeados (como mínimo, 1): Príncipe de Vergara, 214 m (3 minutos, desde la boca
   "Alcalá"), y Velázquez, 270 m (3 minutos, desde la boca de Goya esquina a Castelló). La boca "Alcalá" está
   sobre la escalera que baja al vestíbulo, que solo enlaza con pasillos subterráneos: por eso la ruta solo se
   engancha a tramos a los que se llega desde la puerta.
6. **Rótulos.** En el punto medio entre dos cruces seguidos (así no caen encima de otra calle), girados en el
   sentido de la calle y nunca boca abajo. Primero las calles grandes y Jorge Juan; una misma calle no se repite
   a menos de 450 m y dos rótulos no quedan a menos de 70 m.
7. **Escritura.** El SVG se escribe en `contacto.html` entre `<!-- mapa:inicio -->` y `<!-- mapa:fin -->`, con
   `role="img"`, `<title>` y `<desc>`. La descripción la escribe el script con los minutos calculados. Va dentro
   de la página, y no en un archivo aparte, para que funcione con doble clic (`file://`).

### Cómo funciona en la página (`js/mapa.js`)

- **Una sola fórmula:** pantalla = metros × zoom + desplazamiento. El zoom son píxeles por metro y el
  desplazamiento (x, y), dónde cae la esquina del mapa. Al arrancar, el `viewBox` del SVG se iguala al tamaño del
  marco en píxeles, y el grupo del dibujo (`.mapa__mundo`) recibe `transform: translate(x, y) scale(zoom)`. El
  navegador mueve y escala el dibujo sin recalcular la página.
- **Rótulos y blips no se escalan** (las letras serían gigantes o diminutas): se colocan con un `translate` en el
  punto que da la misma fórmula. Todos llevan la misma transición (0,45 s, la curva de la web), así que van
  pegados al dibujo mientras se mueve. La ruta tiene siempre el mismo grosor en la pantalla: con JavaScript, su
  ancho se divide entre el zoom (variable `--mapa-zoom`, solo en el grupo de la ruta); sin él, con
  `vector-effect: non-scaling-stroke`. Con el mapa alejado, solo se ven los rótulos principales.
- **Zoom:** "+" y "−" multiplican o dividen el zoom por 1,5 sin mover el centro de la vista. El mínimo es el que
  hace que el dibujo llene el marco y el máximo, 4 px por metro. El desplazamiento se limita para que nunca se
  vea fuera del dibujo. Al abrir y con "Centrar en Noctua", Noctua queda en el centro y las dos estaciones con
  ruta, a la vista.
- **Mover el mapa:** arrastrando con el ratón, con un dedo o con un lápiz (los mismos eventos de puntero para
  los tres `pointerType`, con `setPointerCapture`), con las flechas del teclado cuando el mapa tiene el foco (90
  px cada vez; "+" y "−" también acercan y alejan) y con cuatro botones de dirección. Hasta diciembre de 2026 el
  dedo no movía el mapa; ahora sí (ver más abajo). Los botones siguen ahí para quien no puede arrastrar ni
  pellizcar (pauta WCAG 2.5.7).
- **Con el dedo (desde diciembre de 2026):** un dedo arrastra el mapa y dos lo acercan o lo alejan (pellizco).
  Se lleva la cuenta de los punteros que tocan el mapa en un objeto, uno por `pointerId`, con su posición. En el
  pellizco, el zoom es el del principio multiplicado por la distancia actual entre los dedos dividida entre la del
  principio, con los mismos límites que "+" y "−"; el punto del mapa que había entre los dos dedos se queda entre
  ellos (si los dedos se mueven juntos, el mapa los sigue). Si se levanta un dedo, el otro sigue arrastrando, y un
  tercer dedo no hace nada. Un toque que se mueve menos de 4 px (el mismo umbral que el del ratón) no es un
  arrastre: en un blip abre su tarjeta y en el mapa la cierra. Si el gesto empieza en un blip, el puntero no se
  captura hasta que se mueve más de 4 px: así el toque sigue llegando al blip, y un arrastre que empieza en él
  mueve el mapa sin abrir la tarjeta (con el ratón, igual).
- **`touch-action: none`** en el visor y en los blips: le dice al navegador que no use los gestos sobre el mapa
  para desplazar la página ni para su propio zoom. Sin él, el navegador desplaza la página a la vez que el mapa y,
  en cuanto empieza a desplazarla, cancela los eventos de puntero (`pointercancel`). El mapa mide 420 px de alto en
  el móvil: en una pantalla de 360 × 780 quedan 360 px fuera de él para desplazar la página con el dedo. Sin
  JavaScript no se aplica (el mapa es una imagen fija y el dedo desplaza la página también encima de él).
- **Leyenda:** tres botones con `aria-pressed` (Noctua, Metro y Ruta). Cada uno pone o quita una clase en el
  mapa, y el CSS oculta esa capa con `visibility: hidden` (así sus botones también salen del orden del
  tabulador).
- **Blips y tarjetas:** son botones HTML encima del dibujo, no elementos del SVG: el SVG es una imagen
  (`role="img"`) y lo que hay dentro no se puede usar con el teclado ni lo anuncia el lector de pantalla. Se
  abren al pulsar (no al pasar el ratón). La tarjeta es un diálogo no modal: recibe el foco, se cierra con
  Escape, con su botón o con un clic en el mapa, y el foco vuelve al blip. Si se llega con el tabulador a un
  blip que está fuera de la vista, el mapa se centra en él. El nombre de los blips de metro ("Metro Velázquez,
  línea 4") va dentro del botón como texto oculto (`visually-hidden`), no en un `aria-label`, y la "M" y las
  líneas llevan `aria-hidden`: así el nombre contiene lo que se ve (regla de axe "label-content-name-mismatch").
  El de Noctua, que solo tiene el dibujo de la lechuza, sí lleva `aria-label`.
- **Escala y brújula:** la escala mide 100 m y cambia a 50, 200 o 500 m, o a 1, 2 o 5 km, si con el zoom
  quedaría muy corta o muy larga. El norte está siempre arriba.
- **Movimiento reducido:** sin transiciones (el mapa salta directamente) y el anillo de Noctua se queda quieto.
- **Sin JavaScript:** se ve el mapa fijo, centrado en Noctua, con la ruta y blips sencillos; los botones y la
  escala no aparecen. El texto de "Cómo llegar" sigue siendo la alternativa al mapa.
- **Sin servicios de fuera:** no hay teselas, ni Leaflet, ni llamadas a otros servidores al abrir la página o al
  usar el mapa. La única petición es la del mapa de Madrid (`data/mapa-madrid.json`, de la propia web; ver más
  abajo).

### Decisiones tomadas al hacerlo (para revisar)

- La zona tiene a Noctua en el centro, así que es un poco más ancha que de Serrano a Príncipe de Vergara (llega
  hasta Conde de Peñalver) y baja hasta el Estanque Grande del Retiro.
- Se muestran siete estaciones (las que están a menos de 900 m andando), pero solo se dibuja la ruta desde las
  dos que cita la web. Las demás tienen su tarjeta con los minutos.
- El botón "Ver en el mapa" de la columna de datos pasa a ser el enlace "Ver el mapa del barrio", que baja al
  mapa; el botón a OpenStreetMap está ahora bajo el mapa, con el nombre "Cómo llegar". Abre las indicaciones de
  OSM con Noctua como destino (falta escribir el punto de partida), en lugar de la búsqueda de antes.
- En el móvil, el mapa no se movía con el dedo: no se podía probar bien sin un teléfono real y era fácil
  romper el desplazamiento de la página. Al probarlo en un iPhone parecía roto, así que en diciembre de 2026 se
  añadieron el arrastre con un dedo y el pellizco (ver "Con el dedo", más arriba).
- El aviso legal cita también los datos de OpenStreetMap (apartado de propiedad intelectual).

### Madrid entero dentro de la M-30 (diciembre de 2026)

El mapa del barrio medía 1,5 × 2,4 km: al arrastrarlo, enseguida se llegaba a un borde. Ahora, al alejarse, se ve
todo Madrid dentro de la M-30, con el mismo estilo. Se descartaron los mapas de teselas (MapLibre con
OpenFreeMap, por ejemplo): el mapa dejaría de funcionar si ese servicio falla o cambia sus condiciones. Así, todo
lo que necesita el mapa está en la web.

- **Datos:** OpenStreetMap (© colaboradores de OpenStreetMap, ODbL 1.0), descargados el 13 de diciembre de 2026
  con la Overpass API (servidor de maps.mail.ru; el principal, overpass-api.de, no respondía). La consulta está en
  `consultaOverpassMadrid` y pide, en el recuadro 40,382–40,480 N y 3,655–3,745 O: las calles, los caminos que no
  son aceras, los parques, el agua, el metro y los límites de los distritos y los barrios (`boundary=administrative`,
  niveles 9 y 10, solo el nombre y el centro). Se guardan comprimidos en `tools/datos-mapa/osm-madrid-m30.json.gz`
  (2,7 MB, 191 499 elementos). Los caminos solo se dejan dentro de los parques, como en el barrio.
- **Generación:** el mismo `node tools/generar-mapa.js` hace primero el barrio y luego Madrid, con las mismas
  funciones (proyección, recorte, simplificación, tipos de calle y rótulos). Escribe `data/mapa-madrid.json` y su
  copia `data/mapa-madrid.js` para `file://` (apartado 2). El mapa mide 7638 × 10 882 m y está desplazado un
  número entero de metros (4709, 5050) respecto al del barrio, para que los dos encajen sin moverse.
- **Peso:** 473 KB, unos 210 KB comprimido (GitHub Pages lo sirve con gzip). Para dejarlo así: no se dibujan las
  manzanas (el fondo es un rectángulo del mismo color y las calles se ven encima), la simplificación quita los
  puntos a menos de 1,5 m de la recta, solo se dibujan los parques de más de 800 m², los tramos seguidos de una
  misma calle se unen en una línea y cada punto se escribe relativo al anterior. El catálogo, para comparar, pesa
  unos 740 KB.
- **Cuándo se carga:** no al abrir Contacto, sino cuando el mapa está a menos de 600 px de verse
  (`IntersectionObserver`), con `NoctuaDatos.mapaMadrid()`. Entonces `js/mapa.js` cambia el dibujo del barrio por
  el de Madrid sin que se note: mantiene el zoom y el punto que se ve, y si se está arrastrando, el mapa sigue al
  dedo o al ratón. Si el archivo no llega, se queda el del barrio, sin errores. El título, la descripción y el
  nombre del mapa para el lector de pantalla se cambian también.
- **Cuadros de 1 km:** cada capa (parques, caminos, agua y los cinco tipos de calle) se parte en cuadros de 1 × 1
  km, un `<path>` por cuadro y capa (976 en total). Así el navegador no repinta lo que queda fuera de la vista.
- **Rótulos:** el generador los coloca y comprueba que no se monten (cajas giradas, con el teorema del eje
  separador). Cada tipo aparece a partir de un zoom: los 6 distritos solo de lejos; los 57 barrios, los 16 parques
  grandes y las 97 marcas de metro a media distancia; las 95 avenidas algo más cerca, y las 1470 calles y los 85
  nombres de estación, de cerca. `js/mapa.js` solo crea los rótulos que caen en la vista (con 250 px de margen) y
  los pone en una capa aparte, que no se escala con el dibujo. La M-30 se llama «Calle 30» en OSM, así que el
  rótulo dice «M-30»; los túneles, los ramales y las calzadas laterales de la M-30 no llevan rótulo.
- **Nivel de detalle:** el mapa recibe una clase según el zoom: muy lejos se ocultan las calles normales, las
  peatonales, los caminos y los blips de metro; y aún más lejos, las calles que quedan se dibujan más anchas para
  que se sigan viendo.
- **Fluidez:** con tanto dibujo, repintar el SVG en cada paso del zoom iba a saltos. Ahora, durante la animación
  del zoom o del pellizco, se escala la imagen ya pintada (`transform` sobre el SVG, que hace la tarjeta gráfica) y,
  al terminar (0,48 s o al soltar los dedos), se vuelve a dibujar nítido una sola vez. Al arrastrar una vista
  grande (más de 1 km²), las líneas se dibujan sin suavizar los bordes (`shape-rendering: optimizeSpeed`) y se
  suavizan al soltar; la primera vez que el mapa se ve, se pinta un fotograma así para que el primer arrastre no
  se atasque. La animación de los rótulos y del zoom usa solo `transform` y `opacity`, y con movimiento reducido
  no hay animación.
- **Texto de la página:** "Cómo llegar" termina ahora con "… o aléjate para recorrer Madrid entero dentro de la
  M-30."
