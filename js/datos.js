/* ==========================================================================
   Noctua Automóviles · Carga de datos (coches, noticias y reseñas) con jQuery
   --------------------------------------------------------------------------
   Los datos están en data/coches.json, data/noticias.json y data/resenas.json.
   El mapa de Madrid de Contacto (data/mapa-madrid.json) se carga igual.

   ¿Por qué hay también data/coches.js y data/noticias.js?
   - En GitHub Pages la web se sirve por https:// y $.getJSON funciona.
   - Si se abre index.html con doble clic (desde el ZIP), la dirección empieza
     por file:// y el navegador BLOQUEA las peticiones AJAX a otros archivos
     locales por seguridad. $.getJSON falla.
   - Un archivo .js cargado con una etiqueta <script> sí se puede leer desde
     file://. Por eso, en file:// (o si $.getJSON falla) cargamos la copia .js,
     que guarda los mismos datos en la variable global window.NOCTUA_DATOS.
   Las copias .js se generan con: node tools/generar-copias-js.js
   ========================================================================== */

const NoctuaDatos = (function () {
  'use strict';

  /* Ruta base de la web, calculada a partir de la ubicación de ESTE archivo
     (…/js/datos.js). Así funciona igual desde index.html que desde una
     página en una subcarpeta (como docs/). */
  const rutaScript = document.currentScript.src;
  const BASE = rutaScript.substring(0, rutaScript.lastIndexOf('/js/') + 1);

  // Guardamos lo ya cargado para no pedir dos veces el mismo archivo
  const cache = {};

  /* Carga la copia .js insertando una etiqueta <script> en la página.
     Devuelve una promesa de jQuery ($.Deferred). */
  function cargarCopiaJs(nombre) {
    const aplazado = $.Deferred();
    const script = document.createElement('script');
    script.src = BASE + 'data/' + nombre + '.js';
    script.onload = function () {
      const datos = window.NOCTUA_DATOS && window.NOCTUA_DATOS[nombre];
      if (datos) {
        aplazado.resolve(datos);
      } else {
        aplazado.reject();
      }
    };
    script.onerror = function () {
      aplazado.reject();
    };
    document.head.appendChild(script);
    return aplazado.promise();
  }

  /* Carga un conjunto de datos ("coches" o "noticias").
     En http/https: 1.º $.getJSON; 2.º, si falla, la copia .js.
     En file://: directamente la copia .js.
     Devuelve una promesa: quien la llama usa .done(function (datos) {…}). */
  function cargar(nombre) {
    if (cache[nombre]) {
      return cache[nombre];
    }

    const aplazado = $.Deferred();

    /* Si sabemos de antemano que estamos en file://, vamos directos a la copia
       .js: $.getJSON fallaría seguro y dejaría errores rojos en la consola. */
    if (window.location.protocol === 'file:') {
      cache[nombre] = cargarCopiaJs(nombre)
        .then(function (datos) {
          NoctuaDatos.origen = 'js';
          return datos;
        }, function () {
          return 'No se han podido cargar los datos de ' + nombre + '.';
        });
      return cache[nombre];
    }

    $.getJSON(BASE + 'data/' + nombre + '.json')
      .done(function (datos) {
        NoctuaDatos.origen = 'json';
        aplazado.resolve(datos);
      })
      .fail(function () {
        // El JSON no ha llegado (servidor caído, archivo con errores…): probamos con la copia .js
        cargarCopiaJs(nombre)
          .done(function (datos) {
            NoctuaDatos.origen = 'js';
            aplazado.resolve(datos);
          })
          .fail(function () {
            aplazado.reject('No se han podido cargar los datos de ' + nombre + '.');
          });
      });

    cache[nombre] = aplazado.promise();
    return cache[nombre];
  }


  /* ---------- Utilidades para mostrar los datos ---------- */

  /* Formatea un número según la norma de la RAE: sin separador hasta 4 cifras
     (9800) y, desde 5 cifras, grupos de tres separados por un espacio fino
     que no se parte al final de línea (244 900). Decimales con coma (3,4). */
  function formatearNumero(numero) {
    const partes = String(numero).split('.');
    let entero = partes[0];
    if (entero.length > 4) {
      entero = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    return partes.length > 1 ? entero + ',' + partes[1] : entero;
  }

  function formatearPrecio(precio) {
    return formatearNumero(precio) + ' €'; // espacio que no se parte entre la cifra y el símbolo
  }

  /* Convierte "2026-11-28" en "28 de noviembre de 2026" */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function formatearFecha(fechaIso) {
    const [anio, mes, dia] = fechaIso.split('-').map(Number);
    return dia + ' de ' + MESES[mes - 1] + ' de ' + anio;
  }

  /* Cada foto existe en dos tamaños: archivo-800.webp y archivo-1600.webp.
     Esta función crea la etiqueta <img> con srcset para que el navegador
     elija el tamaño adecuado, y con carga diferida (lazy loading). */
  function crearImagen(foto, tamanos) {
    return $('<img>', {
      src: BASE + foto.archivo + '-800.webp',
      srcset: BASE + foto.archivo + '-800.webp 800w, ' + BASE + foto.archivo + '-1600.webp 1600w',
      sizes: tamanos || '(min-width: 992px) 33vw, (min-width: 768px) 50vw, 100vw',
      alt: foto.alt,
      loading: 'lazy',
      decoding: 'async'
    })
      /* width y height van con .attr() y no dentro del objeto de arriba:
         ahí jQuery llamaría a sus métodos .width() y .height(), que ponen un
         estilo en línea (height: 533px) y deforman la foto. Como atributos,
         solo indican la proporción para reservar el hueco antes de cargarla. */
      .attr({ width: 800, height: 533 });
  }

  /* Crea la tarjeta de un coche (la usan el inicio y el catálogo).
     Usamos .text() en lugar de concatenar HTML: así ningún texto de los
     datos se interpreta como código. */
  function crearTarjetaCoche(coche) {
    const $tarjeta = $('<article>', { class: 'tarjeta-coche' });

    $('<div>', { class: 'tarjeta-coche__imagen' })
      .append(crearImagen(coche.fotos[0]))
      .appendTo($tarjeta);

    const $cuerpo = $('<div>', { class: 'tarjeta-coche__cuerpo' }).appendTo($tarjeta);
    $('<p>', { class: 'tarjeta-coche__marca' })
      //  : espacio que no se parte, para que "km" no se quede solo en la línea siguiente
      .text(coche.marca + ' · ' + coche.estado + (coche.kilometros ? ', ' + formatearNumero(coche.kilometros) + ' km' : ''))
      .appendTo($cuerpo);

    $('<h3>', { class: 'tarjeta-coche__modelo' })
      .append(escribirSinCortes($('<a>', { class: 'tarjeta-coche__enlace', href: BASE + 'coche.html?id=' + coche.id }), coche.modelo))
      .appendTo($cuerpo);

    const $datos = $('<dl>', { class: 'tarjeta-coche__datos' }).appendTo($cuerpo);
    [
      ['Potencia', formatearNumero(coche.potencia) + ' CV'],
      // toFixed(1): siempre un decimal, para que 3 se lea "3,0 s"
      ['0-100 km/h', formatearNumero(coche.aceleracion.toFixed(1)) + ' s'],
      ['Punta', formatearNumero(coche.velocidadMaxima) + ' km/h']
    ].forEach(function (dato) {
      $('<div>')
        .append($('<dt>').text(dato[0]))
        .append($('<dd>', { class: 'cifra' }).text(dato[1]))
        .appendTo($datos);
    });

    $('<div>', { class: 'tarjeta-coche__pie' })
      .append($('<span>', { class: 'tarjeta-coche__precio cifra' }).text(formatearPrecio(coche.precio)))
      .append($('<span>', { class: 'tarjeta-coche__etiqueta' }).text(coche.tipo))
      .appendTo($cuerpo);

    /* Corazón de favoritos (js/favoritos.js). Va al final de la tarjeta y
       FUERA del enlace: un botón dentro de un enlace no es HTML válido, y al
       pulsarlo se abriría la ficha. El CSS lo coloca encima de la foto.
       typeof: la guía de estilo usa este archivo sin cargar favoritos.js. */
    if (typeof NoctuaFavoritos !== 'undefined') {
      $tarjeta.append(NoctuaFavoritos.crearBoton(coche));
    }

    return $tarjeta;
  }

  /* Escribe un nombre en un elemento sin que las palabras con guion se partan
     al final de la línea. El navegador puede cortar justo después de un guion,
     y "GT-R" o "RX-7" quedarían repartidos en dos líneas ("GT-" / "R"). Cada
     palabra con guion va en un <span class="sin-corte"> (white-space: nowrap
     en el CSS). Todo se escribe como texto, nunca como HTML. */
  function escribirSinCortes($elemento, texto) {
    // split con paréntesis conserva los espacios entre las palabras
    $.each(texto.split(/(\s+)/), function (i, trozo) {
      if (trozo.indexOf('-') !== -1) {
        $('<span>', { class: 'sin-corte' }).text(trozo).appendTo($elemento);
      } else {
        $elemento.append(document.createTextNode(trozo));
      }
    });
    return $elemento;
  }

  /* Los demás coches, del más parecido al menos parecido a uno dado:
     primero los de la misma época (clásicos o actuales), después los del
     mismo tipo y, dentro de cada grupo, los de precio más cercano. La usan
     la ficha ("También te puede gustar") y el comparador
     (para proponer un rival). */
  function cochesParecidos(coche, coches) {
    return $.grep(coches, function (otro) { return otro.id !== coche.id; })
      .sort(function (a, b) {
        /* Un clásico se parece antes a otro clásico, y un coche actual a otro
           actual: un R34 y un 911 GT3 cuestan lo mismo, pero no son rivales.
           true - false = 1: el de la misma época va antes */
        const esClasico = coche.estado === 'Clásico';
        const mismaEpoca = ((b.estado === 'Clásico') === esClasico) - ((a.estado === 'Clásico') === esClasico);
        // Después, el del mismo tipo y, por último, el de precio más cercano
        const mismoTipo = (b.tipo === coche.tipo) - (a.tipo === coche.tipo);
        return mismaEpoca || mismoTipo || Math.abs(a.precio - coche.precio) - Math.abs(b.precio - coche.precio);
      });
  }

  /* Devuelve una copia de las noticias ordenada de la más reciente a la más
     antigua. Las fechas están en formato ISO (2026-11-28), así que basta con
     compararlas como texto. slice() hace la copia: no tocamos el original. */
  function ordenarPorFecha(noticias) {
    return noticias.slice().sort(function (a, b) {
      return b.fecha.localeCompare(a.fecha);
    });
  }

  /* Crea la tarjeta de una noticia (la usan el inicio y Novedades).
     variante: 'destacada' (grande, con resumen), 'compacta' (foto a un lado,
     sin resumen) o nada (normal, con resumen).
     tamanos: el atributo sizes de la foto, según lo que ocupe en la página. */
  function crearTarjetaNoticia(noticia, variante, tamanos) {
    const $tarjeta = $('<article>', { class: 'tarjeta-noticia' });
    if (variante) {
      $tarjeta.addClass('tarjeta-noticia--' + variante);
    }

    $('<div>', { class: 'tarjeta-noticia__imagen' })
      .append(crearImagen(noticia.imagen, tamanos))
      .appendTo($tarjeta);

    const $cuerpo = $('<div>', { class: 'tarjeta-noticia__cuerpo' }).appendTo($tarjeta);

    /* Categoría y fecha. <time datetime> da la fecha en un formato que entienden
       las máquinas. El punto que las separa lo pone el CSS (::after), porque en
       las tarjetas compactas la categoría va en su propia línea y sin punto. */
    $('<p>', { class: 'tarjeta-noticia__meta' })
      .append($('<span>', { class: 'tarjeta-noticia__categoria' }).text(noticia.categoria))
      .append($('<time>', { datetime: noticia.fecha }).text(formatearFecha(noticia.fecha)))
      .appendTo($cuerpo);

    $('<h3>', { class: 'tarjeta-noticia__titulo' })
      .append($('<a>', { class: 'tarjeta-noticia__enlace', href: BASE + 'noticia.html?id=' + noticia.id }).text(noticia.titulo))
      .appendTo($cuerpo);

    if (variante !== 'compacta') {
      $('<p>', { class: 'tarjeta-noticia__resumen' }).text(noticia.resumen).appendTo($cuerpo);
    }

    return $tarjeta;
  }


  /* ---------- Reseñas de clientes (data/resenas.json) ---------- */

  /* Estrella de 5 puntas propia (no es de ningún juego ni banco de iconos).
     Cada estrella lleva dos trazados iguales: el de abajo es el hueco gris y
     el de encima, la "luz" blanca con contorno negro. El CSS enciende la luz
     cambiando solo su opacidad, así que el hueco gris nunca desaparece. */
  const TRAZADO_ESTRELLA = 'M12 2.6l2.85 6.05 6.65.8-4.9 4.6 1.25 6.6L12 17.4l-5.85 3.25 1.25-6.6-4.9-4.6 6.65-.8z';
  const SVG_ESTRELLA =
    '<svg class="estrella" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">' +
      '<path class="estrella__hueco" d="' + TRAZADO_ESTRELLA + '"/>' +
      '<path class="estrella__luz" d="' + TRAZADO_ESTRELLA + '"/>' +
    '</svg>';

  /* Crea las 5 estrellas de una valoración.
     - role="img" y aria-label: el lector de pantalla lee una sola frase
       ("Valoración: 4 de 5 estrellas") y no cinco dibujos sueltos.
     - Cada estrella lleva aria-hidden="true" (ya está en SVG_ESTRELLA).
     - Las encendidas llevan la clase estrella--llena: Math.round(4,6) = 5.
     etiqueta (opcional) sustituye a la frase, p. ej. en la media.
     El SVG se escribe como texto fijo (no lleva ningún dato del JSON). */
  function crearEstrellas(valor, etiqueta) {
    const llenas = Math.round(valor);
    const $estrellas = $('<span>', {
      class: 'estrellas',
      role: 'img',
      'aria-label': etiqueta || 'Valoración: ' + formatearNumero(valor) + ' de 5 estrellas'
    });
    for (let i = 1; i <= 5; i++) {
      $(SVG_ESTRELLA).toggleClass('estrella--llena', i <= llenas).appendTo($estrellas);
    }
    return $estrellas;
  }

  /* Resumen de todas las reseñas: media, total y cuántas hay de cada número
     de estrellas (para las barras). La media es la suma de las estrellas
     dividida entre el número de reseñas, redondeada a un decimal. */
  function resumirResenas(resenas) {
    const porEstrellas = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let suma = 0;
    $.each(resenas, function (i, resena) {
      suma += resena.estrellas;
      porEstrellas[resena.estrellas]++;
    });
    const media = resenas.length ? Math.round(suma / resenas.length * 10) / 10 : 0;
    return {
      media: media,
      // toFixed(1): siempre con un decimal ("5,0" y no "5"); formatearNumero cambia el punto por la coma
      mediaTexto: formatearNumero(media.toFixed(1)),
      total: resenas.length,
      porEstrellas: porEstrellas
    };
  }

  /* Crea la tarjeta de una reseña (la usan el inicio y Nosotros).
     Es un <figure>: la cita (<blockquote>) y quién la dice (<figcaption>).
     coches: los coches del JSON, para escribir el nombre del coche en el
     enlace. Si el coche de la reseña ya no está en el catálogo, no hay enlace. */
  function crearTarjetaResena(resena, coches) {
    const $tarjeta = $('<figure>', { class: 'tarjeta-resena' });

    $('<div>', { class: 'tarjeta-resena__cabecera' })
      .append(crearEstrellas(resena.estrellas))
      .append($('<span>', { class: 'tarjeta-resena__servicio' }).text(resena.servicio))
      .appendTo($tarjeta);

    $('<blockquote>', { class: 'tarjeta-resena__texto' })
      .append($('<p>').text(resena.texto))
      .appendTo($tarjeta);

    const $autor = $('<figcaption>', { class: 'tarjeta-resena__autor' })
      .append($('<strong>').text(resena.nombre))
      .append($('<span>').text(resena.ciudad + ' · ')
        .append($('<time>', { datetime: resena.fecha }).text(formatearFecha(resena.fecha))))
      .appendTo($tarjeta);

    /* El enlace al coche va DENTRO del figcaption, al final: en un <figure>,
       el figcaption tiene que ser el primer o el último hijo. Detrás de él,
       el HTML no sería válido (lo detectó el validador con la página ya montada). */
    const coche = $.grep(coches || [], function (otro) { return otro.id === resena.coche; })[0];
    if (coche) {
      $('<a>', { class: 'enlace-linea tarjeta-resena__coche', href: BASE + 'coche.html?id=' + coche.id })
        .text('Ver el ' + coche.marca + ' ' + coche.modelo)
        .appendTo($autor);
    }
    return $tarjeta;
  }

  /* ---------- Fechas locales (las usan la ficha y Servicios) ---------- */

  // Fecha local en formato ISO ("2026-12-10"). toISOString() no sirve: usa la hora UTC
  // y, cerca de medianoche, daría el día anterior o el siguiente.
  function fechaIso(fecha) {
    const dosCifras = function (n) { return (n < 10 ? '0' : '') + n; };
    return fecha.getFullYear() + '-' + dosCifras(fecha.getMonth() + 1) + '-' + dosCifras(fecha.getDate());
  }

  // "2026-12-10" → objeto Date a las 00:00 de ese día (hora local)
  function aFecha(iso) {
    const partes = iso.split('-').map(Number);
    return new Date(partes[0], partes[1] - 1, partes[2]);
  }

  // Suma días a una fecha ISO y devuelve otra fecha ISO ("2026-12-10" + 3 → "2026-12-13")
  function sumarDias(iso, dias) {
    const fecha = aFecha(iso);
    fecha.setDate(fecha.getDate() + dias);
    return fechaIso(fecha);
  }


  /* ---------- Financiación (la usan Servicios y la ficha) ---------- */

  /* Condiciones de la calculadora. Están aquí, en un solo sitio, para que la
     página de Servicios y la línea "Financiación: desde…" de la ficha den
     siempre la misma cuota. El TIN es inventado (proyecto académico). */
  const FINANCIACION = {
    tin: 6.99,          // tipo de interés nominal anual, en %
    entrada: 20,        // entrada por defecto, en % del precio
    entradaMaxima: 50,
    plazo: 60,          // plazo por defecto, en meses
    plazoMinimo: 24,
    plazoMaximo: 96
  };

  /* Cuota mensual con el sistema francés (cuotas iguales todos los meses):

         cuota = C · i / (1 − (1 + i)^−n)

     C = importe financiado (precio − entrada)
     i = interés de cada mes: el TIN anual en tanto por uno, entre 12
         (6,99 % → 0,0699 / 12 = 0,005825)
     n = número de meses
     Cada cuota paga los intereses del mes sobre lo que aún se debe y el resto
     devuelve una parte del préstamo; la fórmula calcula la cuota fija con la
     que, al final de los n meses, la deuda queda exactamente en 0.
     La cuota se redondea al euro, y el total a pagar se calcula con esa
     cuota redondeada, para que cuadre con lo que se ve en pantalla. */
  function calcularCuota(precio, entradaPorcentaje, meses) {
    const entrada = Math.round(precio * entradaPorcentaje / 100);
    const financiado = precio - entrada;
    const i = FINANCIACION.tin / 100 / 12;
    const cuota = Math.round(financiado * i / (1 - Math.pow(1 + i, -meses)));
    return {
      entrada: entrada,
      financiado: financiado,
      cuota: cuota,
      total: entrada + cuota * meses // lo que se paga en total: la entrada y todas las cuotas
    };
  }

  // Lo que el resto de archivos pueden usar
  return {
    base: BASE,
    origen: null, // 'json' o 'js': de dónde salieron los datos
    cargar: cargar,
    coches: function () { return cargar('coches'); },
    noticias: function () { return cargar('noticias'); },
    resenas: function () { return cargar('resenas'); },
    mapaMadrid: function () { return cargar('mapa-madrid'); },
    formatearNumero: formatearNumero,
    formatearPrecio: formatearPrecio,
    formatearFecha: formatearFecha,
    crearImagen: crearImagen,
    crearTarjetaCoche: crearTarjetaCoche,
    escribirSinCortes: escribirSinCortes,
    cochesParecidos: cochesParecidos,
    ordenarPorFecha: ordenarPorFecha,
    crearTarjetaNoticia: crearTarjetaNoticia,
    crearEstrellas: crearEstrellas,
    resumirResenas: resumirResenas,
    crearTarjetaResena: crearTarjetaResena,
    fechaIso: fechaIso,
    aFecha: aFecha,
    sumarDias: sumarDias,
    FINANCIACION: FINANCIACION,
    calcularCuota: calcularCuota
  };
})();
