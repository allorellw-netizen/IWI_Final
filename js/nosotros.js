/* ==========================================================================
   Noctua Automóviles · Nosotros (jQuery)
   - Línea temporal que se dibuja al hacer scroll ("Nuestra historia, año a año")
   - Opiniones de clientes (data/resenas.json): resumen con la media y las
     barras de 5 a 1 estrellas, filtro por servicio y tarjetas
   Las animaciones al hacer scroll, los contadores y el carrusel del equipo
   salen de js/main.js; los datos y las tarjetas, de js/datos.js.
   ========================================================================== */

$(function () {
  'use strict';

  /* 1. LÍNEA TEMPORAL ----------------------------------------------------------
     La línea naranja crece al bajar por la página y cada hito se enciende
     cuando la línea llega a su punto.
     - El "lápiz" que dibuja la línea es una altura fija de la ventana: el 70 %
       desde arriba. Todo lo que queda por encima de esa altura está dibujado.
     - progreso = (altura del lápiz − principio del carril) ÷ alto del carril,
       limitado entre 0 y 1. Se aplica con transform: scaleY(progreso), que
       solo anima transform (sin recalcular la página).
     - El evento scroll salta muchas veces por segundo: como en la cabecera,
       se atiende como mucho una vez por fotograma con requestAnimationFrame.
     - Con "reducir movimiento" no se escucha el scroll: la línea se ve entera
       y todos los hitos encendidos (lo asegura también el CSS). */
  const $linea = $('#linea-tiempo');
  const $carril = $linea.find('.linea-tiempo__carril');
  const $progreso = $linea.find('.linea-tiempo__progreso');
  const $hitos = $linea.find('.hito');
  const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* El carril va del punto del primer hito al punto del último (no hasta el
     final del texto del último). Se mide al cargar y al cambiar el tamaño de
     la ventana, porque al girar el móvil los textos ocupan otras líneas. */
  function medirCarril() {
    const $puntos = $hitos.find('.hito__punto');
    const arriba = $puntos.first().offset().top - $linea.offset().top;
    const abajo = $puntos.last().offset().top - $linea.offset().top;
    const radio = $puntos.first().outerHeight() / 2;
    $carril.css({ top: arriba + radio, height: abajo - arriba });
  }

  let esperando = false;
  function dibujar() {
    esperando = false;
    const lapiz = $(window).scrollTop() + $(window).height() * 0.7;
    const inicio = $carril.offset().top;
    const alto = $carril.outerHeight();
    const progreso = Math.min(Math.max((lapiz - inicio) / alto, 0), 1);
    $progreso.css('transform', 'scaleY(' + progreso + ')');

    // Un hito se enciende si su punto ya está por encima del lápiz (y se apaga al volver a subir)
    $hitos.each(function () {
      const $punto = $(this).find('.hito__punto');
      const centro = $punto.offset().top + $punto.outerHeight() / 2;
      $(this).toggleClass('hito--activo', centro <= lapiz);
    });
  }

  function programar() {
    // Con "reducir movimiento" no se dibuja nada: la línea se queda entera
    if (!esperando && !menosMovimiento) {
      esperando = true;
      window.requestAnimationFrame(dibujar);
    }
  }

  // Al cambiar el tamaño, o al terminar de cargar la tipografía (cambia el alto
  // de los textos), se vuelve a medir el carril y a dibujar la línea
  function remedir() {
    medirCarril();
    programar();
  }

  if ($linea.length) {
    medirCarril();
    if (menosMovimiento) {
      $hitos.addClass('hito--activo');
    } else {
      // La clase activa los estados "apagados" del CSS solo cuando el JS va a encenderlos
      $linea.addClass('linea-tiempo--animada');
      dibujar();
      $(window).on('scroll', programar);
    }
    $(window).on('resize load', remedir);
  }


  /* 2. OPINIONES DE CLIENTES ---------------------------------------------------- */
  const $resumen = $('#resumen-resenas');
  const $lista = $('#resenas');
  const $filtro = $('#filtro-resenas');
  const $contador = $('#contador-resenas');

  // "1 opinión" o "12 opiniones"
  function opiniones(numero) {
    return numero + (numero === 1 ? ' opinión' : ' opiniones');
  }

  /* El resumen: la media grande ("4,6"), sus estrellas, el número de opiniones
     y una barra por cada número de estrellas, de 5 a 1. */
  function crearResumen(resenas) {
    const resumen = NoctuaDatos.resumirResenas(resenas);

    const $media = $('<div>', { class: 'resumen-resenas__media' })
      .append($('<p>', { class: 'resumen-resenas__nota cifra' }).text(resumen.mediaTexto))
      .append(NoctuaDatos.crearEstrellas(resumen.media, 'Valoración media: ' + resumen.mediaTexto + ' de 5 estrellas'))
      .append($('<p>', { class: 'resumen-resenas__total' }).text('Media de ' + opiniones(resumen.total)));

    /* Barras: cada una mide la parte de las opiniones que tiene ese número de
       estrellas (8 de 12 = 0,67). jQuery pone esa proporción en la variable
       CSS --proporcion y el CSS la usa en transform: scaleX(), como las barras
       del comparador. Empiezan en 0 y crecen al entrar en la pantalla. */
    const $barras = $('<ul>', { class: 'resumen-resenas__barras', 'aria-label': 'Opiniones por número de estrellas' });
    for (let estrellas = 5; estrellas >= 1; estrellas--) {
      const cuantas = resumen.porEstrellas[estrellas];
      $('<li>')
        .append($('<span>', { class: 'resumen-resenas__etiqueta' }).text(estrellas + (estrellas === 1 ? ' estrella' : ' estrellas')))
        .append($('<span>', { class: 'resumen-resenas__barra', 'aria-hidden': 'true' })
          .append($('<span>').css('--proporcion', resumen.total ? cuantas / resumen.total : 0)))
        // El número se ve solo; "opiniones" lo oye el lector de pantalla ("5 estrellas: 8 opiniones")
        .append($('<span>', { class: 'resumen-resenas__cuantas cifra' })
          .append($('<span>', { class: 'visually-hidden' }).text(': '))
          .append(document.createTextNode(cuantas))
          .append($('<span>', { class: 'visually-hidden' }).text(cuantas === 1 ? ' opinión' : ' opiniones')))
        .appendTo($barras);
    }

    // prepend: delante de la invitación a opinar, que ya está escrita en el HTML
    $resumen.prepend($media, $barras).attr('aria-busy', 'false');
    NoctuaAnimaciones.observar($barras);
    NoctuaAnimaciones.observar($media.find('.estrellas'));
  }

  // El servicio elegido en las pastillas ('' = todas)
  function servicioElegido() {
    return $filtro.find('input:checked').val();
  }

  /* Filtrar: las tarjetas se crean una sola vez y se ocultan con el atributo
     hidden, como en el catálogo (no se vuelven a crear ni a animar las estrellas). */
  function filtrar(animar) {
    const servicio = servicioElegido();
    let visibles = 0;
    $lista.children().each(function () {
      const $tarjeta = $(this);
      const mostrar = !servicio || $tarjeta.data('servicio') === servicio;
      $tarjeta.prop('hidden', !mostrar);
      if (mostrar) {
        visibles++;
        if (animar) {
          // Animación corta de entrada (la misma del catálogo y Novedades)
          $tarjeta.removeClass('entrando');
          void this.offsetWidth; // fuerza al navegador a "olvidar" la animación anterior para repetirla
          $tarjeta.addClass('entrando');
        }
      }
    });

    const total = $lista.children().length;
    $contador.text(servicio ? visibles + ' de ' + opiniones(total) : opiniones(total));

    /* En móvil y tablet la lista es un carrusel: volvemos al principio y
       avisamos con un evento scroll para que recalcule el indicador "1 / n"
       y los botones (NoctuaCarrusel los actualiza al desplazarse). */
    $lista.scrollLeft(0).trigger('scroll');
  }

  $.when(NoctuaDatos.resenas(), NoctuaDatos.coches())
    .done(function (resenas, coches) {
      crearResumen(resenas);

      // De la más reciente a la más antigua (ordenarPorFecha sirve para cualquier lista con fecha)
      $.each(NoctuaDatos.ordenarPorFecha(resenas), function (i, resena) {
        $('<li>', { 'data-animar': '' })
          .data('servicio', resena.servicio)
          .append(NoctuaDatos.crearTarjetaResena(resena, coches))
          .appendTo($lista);
      });
      $lista.attr('aria-busy', 'false');

      filtrar(false);
      NoctuaAnimaciones.observar($lista.children());
      NoctuaAnimaciones.observar($lista.find('.estrellas'));
      NoctuaCarrusel.preparar($lista);

      $filtro.on('change', 'input', function () {
        filtrar(true);
      });
      $filtro.on('submit', function (evento) {
        evento.preventDefault();
      });
    })
    .fail(function () {
      $resumen.attr('aria-busy', 'false');
      $lista.attr('aria-busy', 'false').removeClass('carrusel')
        .append($('<li>').append($('<p>', { class: 'aviso-carga', role: 'status' })
          .text('No hemos podido cargar las opiniones. Inténtalo de nuevo en unos minutos.')));
    });
});
