/* ==========================================================================
   Noctua Automóviles · Página de una noticia (noticia.html?id=…) con jQuery
   1. Lee el id de la URL y busca la noticia en data/noticias.json
      (si no existe, lleva a 404.html)
   2. Rellena la página: títulos, autor, fecha, foto y texto
   3. Si la noticia habla de un coche del catálogo, muestra su tarjeta
   4. Enlaces a la noticia anterior y a la siguiente (por fecha)
   5. Otras noticias: las tres más recientes, sin contar esta
   ========================================================================== */

$(function () {
  'use strict';

  const idNoticia = new URLSearchParams(window.location.search).get('id');

  /* location.replace (y no location.href) sustituye esta dirección en el
     historial: al pulsar "Atrás" en la 404 no se vuelve a la noticia rota. */
  function irA404() {
    window.location.replace(NoctuaDatos.base + '404.html');
  }

  if (!idNoticia) {
    irA404();
    return;
  }


  /* 1. CARGAR LOS DATOS ------------------------------------------------------ */
  NoctuaDatos.noticias()
    .done(function (datos) {
      // De la más reciente a la más antigua: así se saben la anterior y la siguiente
      const noticias = NoctuaDatos.ordenarPorFecha(datos);
      const posicion = $.inArray(idNoticia, $.map(noticias, function (n) { return n.id; }));
      if (posicion === -1) {
        irA404();
        return;
      }
      const noticia = noticias[posicion];

      rellenarPagina(noticia);
      mostrarCoche(noticia);
      mostrarPasos(noticias[posicion + 1], noticias[posicion - 1]);
      mostrarOtras(noticias, noticia);
    })
    .fail(function () {
      $('#titulo-noticia').text('No hemos podido cargar esta noticia');
      $('#noticia-resumen').text('Inténtalo de nuevo en unos minutos o vuelve a Novedades.');
      $('#otras-noticias').attr('aria-busy', 'false');
    });


  /* 2. RELLENAR LA PÁGINA ---------------------------------------------------- */
  function rellenarPagina(noticia) {
    // Título de la pestaña y descripción para buscadores, propios de cada noticia
    document.title = noticia.titulo + ' | Noctua Automóviles';
    $('meta[name="description"]').attr('content', noticia.resumen);

    $('#miga-noticia').text(noticia.categoria);
    $('#noticia-categoria').text(noticia.categoria);
    $('#titulo-noticia').text(noticia.titulo);
    $('#noticia-resumen').text(noticia.resumen);

    // "Por Lucía Ferrer · 28 de noviembre de 2026" (<time datetime> para las máquinas)
    $('#noticia-meta').empty()
      .append('Por ')
      .append($('<strong>').text(noticia.autor))
      .append(' · ')
      .append($('<time>', { datetime: noticia.fecha }).text(NoctuaDatos.formatearFecha(noticia.fecha)));

    // Foto principal: es lo primero que se ve, así que sin carga diferida
    NoctuaDatos.crearImagen(noticia.imagen, '(min-width: 1400px) 1300px, 100vw')
      .attr({ loading: 'eager', fetchpriority: 'high' })
      .prependTo('#noticia-foto');
    // "Foto: @autor en Unsplash" (el banco sale del campo "banco" del JSON)
    const $credito = $('#noticia-credito').empty().append('Foto: ');
    $('<a>', { href: noticia.imagen.enlace, target: '_blank', rel: 'noopener' }).text(noticia.imagen.autor).appendTo($credito);
    $credito.append(' en ' + noticia.imagen.banco);

    // Un párrafo por cada elemento de "contenido"
    const $texto = $('#noticia-texto').empty();
    $.each(noticia.contenido, function (i, parrafo) {
      $('<p>').text(parrafo).appendTo($texto);
    });
  }


  /* 3. EL COCHE DE LA NOTICIA ------------------------------------------------- */
  function mostrarCoche(noticia) {
    if (!noticia.cocheRelacionado) {
      return; // no todas las noticias hablan de un coche: la sección sigue oculta
    }
    NoctuaDatos.coches().done(function (coches) {
      const coche = $.grep(coches, function (c) { return c.id === noticia.cocheRelacionado; })[0];
      if (!coche) {
        return;
      }
      $('#noticia-coche-tarjeta').append(NoctuaDatos.crearTarjetaCoche(coche));
      $('#noticia-coche').prop('hidden', false);
    });
  }


  /* 4. ANTERIOR Y SIGUIENTE --------------------------------------------------- */
  // anterior = la noticia publicada justo antes (más antigua); siguiente = la de después
  function mostrarPasos(anterior, siguiente) {
    const $pasos = $('#noticia-pasos').empty();
    $.each([
      { noticia: anterior, etiqueta: 'Noticia anterior', clase: 'articulo__paso--anterior' },
      { noticia: siguiente, etiqueta: 'Noticia siguiente', clase: 'articulo__paso--siguiente' }
    ], function (i, paso) {
      if (!paso.noticia) {
        return; // la más antigua no tiene anterior y la más reciente no tiene siguiente
      }
      $('<a>', { class: 'articulo__paso ' + paso.clase, href: 'noticia.html?id=' + encodeURIComponent(paso.noticia.id) })
        .append($('<span>', { class: 'articulo__paso-etiqueta' }).text(paso.etiqueta))
        .append($('<span>', { class: 'articulo__paso-titulo' }).text(paso.noticia.titulo))
        .appendTo($pasos);
    });
  }


  /* 5. OTRAS NOTICIAS --------------------------------------------------------- */
  function mostrarOtras(noticias, actual) {
    const $otras = $('#otras-noticias');
    const otras = $.grep(noticias, function (n) { return n.id !== actual.id; }).slice(0, 3);
    $.each(otras, function (i, noticia) {
      $('<div>', { class: 'col-12 col-md-6 col-lg-4', 'data-animar': '' })
        .append(NoctuaDatos.crearTarjetaNoticia(noticia))
        .appendTo($otras);
    });
    $otras.attr('aria-busy', 'false');
    NoctuaAnimaciones.observar($otras.find('[data-animar]'));
    // En móvil y tablet, fila deslizable (las tarjetas ya existen: ya se pueden medir)
    NoctuaCarrusel.preparar($otras);
  }
});
