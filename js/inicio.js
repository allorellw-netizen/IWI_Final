/* ==========================================================================
   Noctua Automóviles · Página de inicio (jQuery)
   - Coches destacados: los que tienen "destacado": true en data/coches.json
   - Novedades: las tres noticias más recientes de data/noticias.json
   - Opiniones: la media y tres reseñas destacadas de data/resenas.json
   Los datos los carga NoctuaDatos (js/datos.js) y las animaciones al hacer
   scroll las gestiona NoctuaAnimaciones (js/main.js).
   ========================================================================== */

$(function () {
  'use strict';

  /* Mensaje para cuando los datos no llegan. role="status" hace que los
     lectores de pantalla lo lean en voz alta. */
  function mostrarError($contenedor, texto) {
    // Sin tarjetas no hay carrusel: el aviso ocupa todo el ancho
    $contenedor.removeClass('carrusel');
    $('<div>', { class: 'col-12' })
      .append($('<p>', { class: 'aviso-carga', role: 'status' }).text(texto))
      .appendTo($contenedor);
    $contenedor.attr('aria-busy', 'false');
  }


  /* 1. COCHES DESTACADOS ---------------------------------------------------- */
  const $destacados = $('#destacados');

  NoctuaDatos.coches()
    .done(function (coches) {
      // $.grep filtra un array: se queda con los coches que cumplen la condición
      const destacados = $.grep(coches, function (coche) {
        return coche.destacado;
      });

      /* Una columna de la rejilla por coche: en escritorio, rejilla de 2 × 2.
         Con 4 en fila, a 1440 px cada dato de la tarjeta tendría solo 69 px y
         "0-100 km/h" se partiría en dos líneas. En móvil y tablet, el CSS
         convierte la fila en un carrusel. */
      $.each(destacados, function (i, coche) {
        $('<div>', { class: 'col-12 col-md-6', 'data-animar': '' })
          .append(NoctuaDatos.crearTarjetaCoche(coche))
          .appendTo($destacados);
      });
      $destacados.attr('aria-busy', 'false');

      // El enlace al catálogo dice cuántos coches hay en total
      $('#enlace-catalogo').text('Ver los ' + coches.length + ' coches del catálogo');

      NoctuaAnimaciones.observar($destacados.children());
      // En móvil y tablet, fila deslizable (las tarjetas ya existen: ya se pueden medir)
      NoctuaCarrusel.preparar($destacados);
    })
    .fail(function () {
      mostrarError($destacados, 'No hemos podido cargar los coches destacados. Puedes verlos todos en el catálogo.');
    });


  /* 2. NOVEDADES ------------------------------------------------------------- */
  const $novedades = $('#novedades');

  NoctuaDatos.noticias()
    .done(function (noticias) {
      // Las tres más recientes: ordenamos por fecha y nos quedamos con las tres primeras
      const recientes = NoctuaDatos.ordenarPorFecha(noticias).slice(0, 3);

      // La más reciente, grande a la izquierda (7 de 12 columnas en escritorio)
      $('<div>', { class: 'col-12 col-lg-7', 'data-animar': '' })
        .append(NoctuaDatos.crearTarjetaNoticia(recientes[0], 'destacada', '(min-width: 992px) 55vw, 100vw'))
        .appendTo($novedades);

      // Las otras dos, compactas y una encima de otra a la derecha
      const $columna = $('<div>', { class: 'col-12 col-lg-5 novedades__lista' }).appendTo($novedades);
      $.each(recientes.slice(1), function (i, noticia) {
        $('<div>', { 'data-animar': '' })
          .append(NoctuaDatos.crearTarjetaNoticia(noticia, 'compacta', '(min-width: 992px) 18vw, 40vw'))
          .appendTo($columna);
      });
      $novedades.attr('aria-busy', 'false');

      NoctuaAnimaciones.observar($novedades.find('[data-animar]'));
      /* En móvil y tablet, las tres noticias en una fila deslizable. La columna
         de las dos pequeñas usa display: contents (ver el CSS), así que sus
         dos tarjetas entran en la fila como si fueran columnas. */
      NoctuaCarrusel.preparar($novedades);
    })
    .fail(function () {
      mostrarError($novedades, 'No hemos podido cargar las novedades. Inténtalo de nuevo en unos minutos.');
    });


  /* 3. OPINIONES DE CLIENTES --------------------------------------------------
     La media de todas las reseñas y tres destacadas: la más reciente de
     5 estrellas de cada servicio (Compra, Alquiler y Taller), para que se vea
     que opinan de todo lo que hacemos. Los coches hacen falta para escribir
     el nombre del coche en el enlace de cada tarjeta. */
  const $resenas = $('#resenas-destacadas');

  $.when(NoctuaDatos.resenas(), NoctuaDatos.coches())
    .done(function (resenas, coches) {
      const resumen = NoctuaDatos.resumirResenas(resenas);
      const $estrellas = NoctuaDatos.crearEstrellas(resumen.media, 'Valoración media: ' + resumen.mediaTexto + ' de 5 estrellas');
      $('#resumen-corto')
        .append($('<p>', { class: 'resumen-corto__nota cifra' }).text(resumen.mediaTexto))
        .append($('<div>')
          .append($estrellas)
          .append($('<p>', { class: 'resumen-corto__total' }).text('Media de ' + resumen.total + ' opiniones')));
      NoctuaAnimaciones.observar($estrellas);

      const recientes = NoctuaDatos.ordenarPorFecha(resenas);
      $.each(['Compra', 'Alquiler', 'Taller'], function (i, servicio) {
        // $.grep filtra y [0] se queda con la primera, que es la más reciente
        const destacada = $.grep(recientes, function (resena) {
          return resena.servicio === servicio && resena.estrellas === 5;
        })[0];
        if (destacada) {
          $('<li>', { class: 'col-12 col-lg-4', 'data-animar': '' })
            .append(NoctuaDatos.crearTarjetaResena(destacada, coches))
            .appendTo($resenas);
        }
      });
      $resenas.attr('aria-busy', 'false');

      NoctuaAnimaciones.observar($resenas.children());
      NoctuaAnimaciones.observar($resenas.find('.estrellas'));
      NoctuaCarrusel.preparar($resenas);
    })
    .fail(function () {
      $resenas.attr('aria-busy', 'false').removeClass('carrusel')
        .append($('<li>', { class: 'col-12' })
          .append($('<p>', { class: 'aviso-carga', role: 'status' }).text('No hemos podido cargar las opiniones. Puedes leerlas en la página Nosotros.')));
    });
});
