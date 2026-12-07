/* ==========================================================================
   Noctua Automóviles · JavaScript común a todas las páginas (jQuery)
   - Cabecera que se vuelve sólida al hacer scroll
   - Menú móvil (abrir, cerrar, tecla Escape)
   - Marcar en el menú la página actual
   - Año actual en el pie
   - Animaciones al hacer scroll (NoctuaAnimaciones)
   ========================================================================== */


/* ANIMACIONES AL HACER SCROLL ==============================================
   Los elementos con el atributo data-animar empiezan ocultos (opacity 0 y un
   poco desplazados, ver el CSS) y aparecen cuando entran en la pantalla.

   - IntersectionObserver avisa cuando un elemento entra en la pantalla. Es
     mucho más eficiente que escuchar el evento scroll y calcular posiciones.
   - Los elementos que entran a la vez (por ejemplo, una fila de tarjetas)
     aparecen uno detrás de otro: cada uno recibe 90 ms más de retardo
     en la variable CSS --retardo.
   - Cada elemento se anima una sola vez: después se deja de observar.
   - Si el usuario pide menos movimiento, o el navegador no conoce
     IntersectionObserver, todo se muestra directamente.

   Está fuera de $(function) para que sea global: las páginas que crean
   contenido con los datos JSON llaman a NoctuaAnimaciones.observar() con
   los elementos nuevos. */
const NoctuaAnimaciones = (function () {
  'use strict';

  const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sinAnimaciones = !('IntersectionObserver' in window) || menosMovimiento;

  /* Las animaciones de jQuery (.animate, .fadeTo…) no dependen del CSS, así que
     el media query de movimiento reducido no las frena. Con $.fx.off = true,
     jQuery las salta y pone directamente el estado final. */
  if (menosMovimiento) {
    $.fx.off = true;
  }

  let observador = null;
  if (!sinAnimaciones) {
    observador = new IntersectionObserver(function (entradas) {
      let orden = 0;
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          // Retardo escalonado, con un máximo para que nada espere demasiado
          $(entrada.target)
            .css('--retardo', Math.min(orden, 5) * 90 + 'ms')
            .addClass('visible');
          orden++;
          observador.unobserve(entrada.target);
        }
      });
    }, {
      // El elemento debe asomar un 10 % y estar por encima del último 8 % de la pantalla
      threshold: 0.1,
      rootMargin: '0px 0px -8% 0px'
    });
  }

  // Recibe un objeto jQuery (o un selector) con los elementos que hay que animar
  function observar(elementos) {
    $(elementos).each(function () {
      if (sinAnimaciones) {
        $(this).addClass('visible');
      } else {
        observador.observe(this);
      }
    });
  }

  return { observar: observar };
})();


// $(function () { ... }) = $(document).ready(): se ejecuta con el DOM ya listo
$(function () {
  'use strict';

  // Guardamos en variables los elementos que usamos varias veces
  // (el $ inicial es una convención para indicar que son objetos jQuery)
  const $ventana = $(window);
  const $body = $('body');
  const $cabecera = $('.cabecera');
  const $botonMenu = $('.boton-menu');
  const $enlacesMenu = $('.navegacion__enlace');


  /* 1. CABECERA SÓLIDA AL HACER SCROLL -------------------------------------
     En las páginas sin foto de portada la cabecera lleva el atributo
     data-siempre-solida y no cambia nunca.
     El evento scroll se dispara muchísimas veces por segundo. Para no
     recalcular en cada una, usamos requestAnimationFrame: como mucho
     una actualización por fotograma. */
  const siempreSolida = $cabecera.is('[data-siempre-solida]');
  let esperandoFotograma = false;

  function actualizarCabecera() {
    // toggleClass(clase, condición): añade la clase si es true y la quita si es false
    $cabecera.toggleClass('cabecera--solida', siempreSolida || $ventana.scrollTop() > 40);
    esperandoFotograma = false;
  }

  $ventana.on('scroll', function () {
    if (!esperandoFotograma) {
      esperandoFotograma = true;
      window.requestAnimationFrame(actualizarCabecera);
    }
  });
  actualizarCabecera(); // por si la página se carga ya desplazada


  /* 2. MENÚ MÓVIL ------------------------------------------------------------ */

  // Retardo escalonado: cada enlace recibe su posición en la variable CSS --i
  // y el CSS la multiplica por 60 ms para que entren uno detrás de otro
  $enlacesMenu.each(function (indice) {
    $(this).css('--i', indice);
  });

  function abrirMenu() {
    $body.addClass('menu-abierto');
    $botonMenu.attr({ 'aria-expanded': 'true', 'aria-label': 'Cerrar el menú' });
    // Llevamos el foco al primer enlace para poder seguir con el teclado
    $enlacesMenu.first().trigger('focus');
  }

  function cerrarMenu() {
    $body.removeClass('menu-abierto');
    $botonMenu.attr({ 'aria-expanded': 'false', 'aria-label': 'Abrir el menú' });
  }

  $botonMenu.on('click', function () {
    if ($body.hasClass('menu-abierto')) {
      cerrarMenu();
    } else {
      abrirMenu();
    }
  });

  // Al elegir una opción, el menú se cierra
  $('.navegacion a').on('click', cerrarMenu);

  // La tecla Escape cierra el menú y devuelve el foco al botón
  $(document).on('keydown', function (evento) {
    if (evento.key === 'Escape' && $body.hasClass('menu-abierto')) {
      cerrarMenu();
      $botonMenu.trigger('focus');
    }
  });

  // Si se agranda la ventana hasta escritorio con el menú abierto, lo cerramos
  $ventana.on('resize', function () {
    if ($ventana.width() >= 992 && $body.hasClass('menu-abierto')) {
      cerrarMenu();
    }
  });


  /* 3. PÁGINA ACTUAL EN EL MENÚ ---------------------------------------------
     Leemos el nombre del archivo de la URL (p. ej. "catalogo.html") y
     marcamos el enlace que apunta a él. aria-current="page" lo anuncia
     también a los lectores de pantalla. */
  let paginaActual = window.location.pathname.split('/').pop();
  if (paginaActual === '') {
    paginaActual = 'index.html'; // la raíz del sitio es el index
  }
  // La ficha de un coche cuenta como parte del catálogo, y una noticia como parte de Novedades
  const equivalencias = { 'coche.html': 'catalogo.html', 'noticia.html': 'novedades.html' };
  paginaActual = equivalencias[paginaActual] || paginaActual;

  $enlacesMenu.filter('[href="' + paginaActual + '"]').attr('aria-current', 'page');


  /* 4. AÑO ACTUAL EN EL PIE ------------------------------------------------- */
  $('#anio-actual').text(new Date().getFullYear());


  /* 5. ANIMACIONES AL HACER SCROLL ------------------------------------------
     Elementos escritos en el HTML. Los que se crean desde el JSON los
     registra el JS de cada página cuando llegan los datos. */
  NoctuaAnimaciones.observar('[data-animar]');
});
