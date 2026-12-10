/* ==========================================================================
   Noctua Automóviles · Novedades (jQuery)
   - Todas las noticias de data/noticias.json, de la más reciente a la más antigua
   - La más reciente, grande y en horizontal; el resto, en rejilla (y en el
     móvil, en una lista compacta)
   - Filtro por categoría con pastillas (creadas a partir de los datos)
   - La categoría elegida se guarda en la dirección: novedades.html?categoria=Eventos
   ========================================================================== */

$(function () {
  'use strict';

  const $noticias = $('#noticias');
  const $categorias = $('#categorias');
  let todas = [];


  /* 1. PREPARAR EL FILTRO ---------------------------------------------------- */

  // Una pastilla por categoría, en orden alfabético. Si se añade una categoría
  // nueva en noticias.json, aparece sola.
  function crearPastillas() {
    const categorias = [];
    $.each(todas, function (i, noticia) {
      if ($.inArray(noticia.categoria, categorias) === -1) {
        categorias.push(noticia.categoria);
      }
    });
    categorias.sort(function (a, b) { return a.localeCompare(b, 'es'); });

    $.each(categorias, function (i, categoria) {
      $('<label>', { class: 'pastilla' })
        .append($('<input>', { type: 'radio', name: 'categoria', value: categoria }))
        .append($('<span>').text(categoria))
        .appendTo($categorias);
    });
  }

  function categoriaElegida() {
    return $categorias.find('input:checked').val();
  }


  /* 2. MOSTRAR LAS NOTICIAS --------------------------------------------------- */

  /* Con pocas noticias es más sencillo volver a crear las tarjetas en cada cambio:
     así la más reciente de la categoría elegida es siempre la grande. Las fotos
     ya descargadas salen de la caché del navegador. */
  function mostrar(animar) {
    const categoria = categoriaElegida();
    const elegidas = $.grep(todas, function (noticia) {
      return !categoria || noticia.categoria === categoria;
    });

    /* Desde 992 px, el resto de noticias va en filas de 3. Si no son múltiplo
       de 3, la última fila quedaría coja (con 7: 3 + 3 + 1, una tarjeta sola).
       Por eso las primeras van de 2 en 2 (col-lg-6): con 7 quedan filas de
       2, 2 y 3; con 5, de 2 y 3. El operador % da el resto de la división. */
    const resto = elegidas.length - 1;
    let anchas = 0;
    if (resto % 3 === 1) {
      anchas = 4;
    } else if (resto % 3 === 2) {
      anchas = 2;
    }

    $noticias.empty();
    $.each(elegidas, function (i, noticia) {
      let $columna;
      if (i === 0 || resto === 1) {
        // La primera, a todo el ancho y en horizontal desde 992 px.
        // Si solo queda otra, también: una sola tarjeta en una fila de 3 quedaría coja.
        $columna = $('<div>', { class: 'col-12' })
          .append(NoctuaDatos.crearTarjetaNoticia(noticia, 'destacada', '(min-width: 992px) 60vw, 100vw')
            .addClass('tarjeta-noticia--horizontal'));
      } else {
        // tarjeta-noticia--lista: en el móvil, foto pequeña a la izquierda y sin resumen (ver el CSS)
        const ancha = i <= anchas;
        // sizes: lo que mide la foto en cada pantalla (en el móvil, unos 40vw, a la izquierda)
        const tamanos = (ancha ? '' : '(min-width: 992px) 33vw, ') + '(min-width: 768px) 50vw, 40vw';
        $columna = $('<div>', { class: 'col-12 col-md-6 ' + (ancha ? 'col-lg-6' : 'col-lg-4') })
          .append(NoctuaDatos.crearTarjetaNoticia(noticia, null, tamanos).addClass('tarjeta-noticia--lista'));
      }
      // Al cargar, aparecen al hacer scroll; al filtrar, con una animación corta
      if (animar) {
        $columna.addClass('entrando');
      } else {
        $columna.attr('data-animar', '');
      }
      $columna.appendTo($noticias);
    });

    // "8 noticias" o "3 de 8 noticias"
    const total = todas.length;
    $('#contador').text(categoria
      ? elegidas.length + ' de ' + total + ' noticias'
      : total + ' noticias');

    if (!animar) {
      NoctuaAnimaciones.observar($noticias.find('[data-animar]'));
    }
  }


  /* 3. LA CATEGORÍA EN LA DIRECCIÓN ------------------------------------------ */

  function guardarEnDireccion() {
    const categoria = categoriaElegida();
    const direccion = window.location.pathname + (categoria ? '?categoria=' + encodeURIComponent(categoria) : '');
    try {
      window.history.replaceState(null, '', direccion);
    } catch (error) {
      // Algún navegador no lo permite en file://: el filtro funciona igual
    }
  }

  /* Marca la categoría que llega en la dirección. Se compara con .filter() y no
     se mete el texto de la URL en un selector: si no es una categoría, se ignora. */
  function leerDireccion() {
    const pedida = new URLSearchParams(window.location.search).get('categoria');
    if (pedida) {
      $categorias.find('input').filter(function () { return this.value === pedida; }).prop('checked', true);
    }
  }


  /* 4. INICIO ------------------------------------------------------------------ */
  NoctuaDatos.noticias()
    .done(function (datos) {
      todas = NoctuaDatos.ordenarPorFecha(datos);
      crearPastillas();
      leerDireccion();
      mostrar(false);
      $noticias.attr('aria-busy', 'false');

      $categorias.on('change', 'input', function () {
        mostrar(true);
        guardarEnDireccion();
      });
      $('#filtro').on('submit', function (evento) {
        evento.preventDefault();
      });
    })
    .fail(function () {
      $noticias.attr('aria-busy', 'false').append($('<div>', { class: 'col-12' })
        .append($('<p>', { class: 'aviso-carga', role: 'status' }).text('No hemos podido cargar las novedades. Inténtalo de nuevo en unos minutos.')));
    });
});
