/* ==========================================================================
   Noctua Automóviles · JavaScript común a todas las páginas (jQuery)
   - Cabecera que se vuelve sólida al hacer scroll (y, con ella, el color
     de la barra de estado de Safari 26 en el iPhone)
   - Menú móvil (abrir, cerrar, tecla Escape)
   - Marcar en el menú la página actual
   - Año actual en el pie
   - Animaciones al hacer scroll y contadores (NoctuaAnimaciones)
   - Carrusel deslizable para móvil y tablet (NoctuaCarrusel)
   - Plegables: acordeones y "Ver más" (NoctuaPlegable)
   - Acordeón de los textos legales en el móvil
   - Botón "Volver arriba" en móvil y tablet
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

  /* CONTADORES: números que suben desde 0 cuando su bloque entra en la pantalla.
     Los usan la ficha de coche y la página Nosotros. Cada número es un elemento
     .cifras__numero con su valor final en data-valor (y, si hace falta,
     data-decimales). .animate() de jQuery no anima solo estilos: aquí anima la
     propiedad "valor" de un objeto normal, { valor: 0 }, y en cada paso (step)
     se escribe el número redondeado con el formato de la RAE. */
  function contar(contenedor) {
    const $contenedor = $(contenedor);
    const $numeros = $contenedor.find('.cifras__numero');

    function formatear(valor, decimales) {
      return NoctuaDatos.formatearNumero(decimales ? valor.toFixed(decimales) : Math.round(valor));
    }

    function empezar() {
      $numeros.each(function () {
        const $numero = $(this);
        const final = Number($numero.data('valor'));
        const decimales = $numero.data('decimales') || 0;
        $({ valor: 0 }).animate({ valor: final }, {
          duration: 1800,
          easing: 'swing',
          step: function (ahora) { $numero.text(formatear(ahora, decimales)); },
          complete: function () { $numero.text(formatear(final, decimales)); }
        });
      });
    }

    // Sin IntersectionObserver (navegadores muy antiguos), se cuenta directamente
    if (!$contenedor.length || !('IntersectionObserver' in window)) {
      empezar();
      return;
    }
    /* En el HTML los números llevan ya su valor final (por si no hay JavaScript).
       Como van a contar desde 0 al aparecer, los ponemos a 0 mientras tanto. */
    $numeros.text('0');
    const observadorCifras = new IntersectionObserver(function (entradas) {
      if (entradas[0].isIntersecting) {
        observadorCifras.disconnect(); // solo una vez
        empezar();
      }
    }, { threshold: 0.4 });
    observadorCifras.observe($contenedor[0]);
  }

  return { observar: observar, contar: contar };
})();


/* CARRUSEL DESLIZABLE (móvil y tablet) =======================================
   El CSS (apartado 18) convierte en una fila deslizable cualquier contenedor
   con la clase .carrusel, pero solo por debajo de 992 px. Este código le
   añade lo que el CSS no puede hacer solo:
   - botones "Anterior" y "Siguiente" y el indicador de posición ("2 / 4"),
     que se actualizan también al deslizar con el dedo;
   - las flechas del teclado (el contenedor recibe el foco con tabindex="0");
   - si todas las tarjetas caben (por ejemplo, en escritorio), oculta los
     controles y quita el tabindex: no hay nada que desplazar.

   Se llama con NoctuaCarrusel.preparar($contenedor) DESPUÉS de crear las
   tarjetas (dentro del .done() de NoctuaDatos), porque antes no hay nada que
   medir. Es global, como NoctuaAnimaciones, para que lo use cada página. */
const NoctuaCarrusel = (function () {
  'use strict';

  const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let numero = 0; // para dar un id a los carruseles que no lo tienen

  function preparar(contenedor) {
    const $fila = $(contenedor);
    const fila = $fila[0];
    // Si no existe o ya se preparó, no hacemos nada (así no se duplican los botones)
    if (!fila || $fila.data('carrusel')) {
      return;
    }
    $fila.data('carrusel', true);

    // aria-controls necesita el id de la fila
    numero++;
    if (!fila.id) {
      fila.id = 'carrusel-' + numero;
    }

    /* Controles: indicador y dos botones. Usamos aria-disabled y no disabled:
       un botón con disabled pierde el foco, y quien avanza con el teclado
       hasta el final se quedaría sin saber dónde está. */
    const $anterior = $('<button>', {
      type: 'button',
      class: 'carrusel__boton carrusel__boton--anterior',
      'aria-label': 'Anterior',
      'aria-controls': fila.id
    });
    const $siguiente = $('<button>', {
      type: 'button',
      class: 'carrusel__boton carrusel__boton--siguiente',
      'aria-label': 'Siguiente',
      'aria-controls': fila.id
    });
    // El indicador es visual: el lector de pantalla ya recorre las tarjetas una a una
    const $posicion = $('<p>', { class: 'carrusel__posicion cifra', 'aria-hidden': 'true' });
    const $controles = $('<div>', { class: 'carrusel__controles', hidden: true })
      .append($posicion)
      .append($('<div>', { class: 'carrusel__botones' }).append($anterior, $siguiente))
      .insertAfter($fila);

    /* Las tarjetas de la fila. Si un hijo tiene display: contents (no tiene
       caja propia, como la columna de las noticias pequeñas del inicio),
       contamos sus hijos, que son los que se ven en la fila. Las ocultas con
       el atributo hidden (p. ej. las reseñas que no cumplen el filtro de
       Nosotros) no ocupan sitio, así que no se cuentan. */
    function tarjetas() {
      return $fila.children().not('[hidden]').map(function () {
        return $(this).css('display') === 'contents' ? $(this).children().get() : this;
      });
    }

    // Distancia de una tarjeta a la siguiente (su ancho más el hueco)
    function paso() {
      const $tarjetas = tarjetas();
      if ($tarjetas.length > 1) {
        return $tarjetas[1].offsetLeft - $tarjetas[0].offsetLeft;
      }
      return fila.clientWidth;
    }

    // Lleva la fila una tarjeta a la derecha (1) o a la izquierda (-1)
    function mover(direccion) {
      fila.scrollBy({
        left: direccion * paso(),
        // Con "reducir movimiento", el salto es directo, sin animación
        behavior: menosMovimiento ? 'auto' : 'smooth'
      });
    }

    function actualizar() {
      /* ¿Se puede desplazar? Solo si el CSS ha activado el desplazamiento
         (overflow-x distinto de visible, es decir, por debajo de 992 px) y
         las tarjetas no caben (scrollWidth: ancho de todo el contenido;
         clientWidth: ancho visible). */
      const desplazable = $fila.css('overflow-x') !== 'visible' && fila.scrollWidth > fila.clientWidth + 1;
      $controles.prop('hidden', !desplazable);
      $fila.toggleClass('carrusel--desplazable', desplazable);
      if (desplazable) {
        $fila.attr('tabindex', '0');
      } else {
        $fila.removeAttr('tabindex');
        return;
      }

      // Cuántas posiciones hay y en cuál estamos (con 2 px de margen por redondeos)
      const maximo = fila.scrollWidth - fila.clientWidth;
      const izquierda = fila.scrollLeft;
      const total = Math.ceil((maximo - 2) / paso()) + 1;
      const alPrincipio = izquierda <= 2;
      const alFinal = izquierda >= maximo - 2;
      const actual = alFinal ? total : Math.round(izquierda / paso()) + 1;

      $posicion.text(actual + ' / ' + total);
      $anterior.attr('aria-disabled', String(alPrincipio));
      $siguiente.attr('aria-disabled', String(alFinal));
      // Al final se quita el degradado del borde: ya no hay nada más que ver
      $fila.toggleClass('carrusel--final', alFinal);
    }

    $anterior.on('click', function () {
      if ($anterior.attr('aria-disabled') !== 'true') {
        mover(-1);
      }
    });
    $siguiente.on('click', function () {
      if ($siguiente.attr('aria-disabled') !== 'true') {
        mover(1);
      }
    });

    // Teclado: con el foco en la fila, las flechas pasan de tarjeta en tarjeta
    $fila.on('keydown', function (evento) {
      if (evento.key === 'ArrowRight') {
        mover(1);
        evento.preventDefault();
      } else if (evento.key === 'ArrowLeft') {
        mover(-1);
        evento.preventDefault();
      }
    });

    /* El evento scroll salta muchas veces por segundo (también al deslizar
       con el dedo): como en la cabecera, actualizamos una vez por fotograma. */
    let esperando = false;
    function programar() {
      if (!esperando) {
        esperando = true;
        window.requestAnimationFrame(function () {
          esperando = false;
          actualizar();
        });
      }
    }
    $fila.on('scroll', programar);
    // Al girar el móvil o cambiar el tamaño de la ventana, las medidas cambian
    $(window).on('resize', programar);

    actualizar();
  }

  return { preparar: preparar };
})();


/* PLEGABLES (acordeones y "Ver más") =========================================
   Un botón abre y cierra un panel con slideToggle de jQuery.
   - aria-controls dice qué panel abre (su id) y aria-expanded si está
     abierto: el lector de pantalla lo anuncia y el CSS gira la flecha.
   - Si el botón tiene data-texto-abierto, su texto cambia al abrirlo
     (p. ej. "Ver la ficha técnica completa" → "Ver menos").
   - Con "reducir movimiento", $.fx.off (ver arriba) hace que se abra sin animación.
   Los botones escritos en el HTML con el atributo data-plegable se preparan
   solos; los que crea el JS de una página llaman a NoctuaPlegable.preparar().
   El segundo parámetro (opcional) dice qué se abre y se cierra, si no es el
   panel de aria-controls (p. ej. solo algunas filas de la ficha técnica). */
const NoctuaPlegable = (function () {
  'use strict';

  // Lo que abre cada botón: el panel que se le pasó o, si no, el de aria-controls
  function panelDe($boton) {
    return $boton.data('panel') || $('#' + $boton.attr('aria-controls'));
  }

  function preparar(boton, panel) {
    const $boton = $(boton);
    $boton.data('panel', panel ? $(panel) : null);
    $boton.data('texto-cerrado', $boton.text());

    $boton.on('click', function () {
      const abrir = $boton.attr('aria-expanded') !== 'true';
      $boton.attr('aria-expanded', String(abrir));
      if ($boton.data('texto-abierto')) {
        $boton.text($boton.data(abrir ? 'texto-abierto' : 'texto-cerrado'));
      }
      // slideDown abre y slideUp cierra. stop(true, true): si se pulsa dos
      // veces seguidas, termina antes la animación anterior.
      const $panel = panelDe($boton).stop(true, true);
      if (abrir) {
        $panel.slideDown(250);
      } else {
        $panel.slideUp(250);
      }
    });
  }

  // Lo deja cerrado de golpe, sin animación (p. ej. al volver al tamaño móvil)
  function cerrar(boton) {
    const $boton = $(boton);
    $boton.attr('aria-expanded', 'false');
    if ($boton.data('texto-abierto')) {
      $boton.text($boton.data('texto-cerrado'));
    }
    panelDe($boton).stop(true, true).hide();
  }

  return { preparar: preparar, cerrar: cerrar };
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
    actualizarBarraEstado();
    esperandoFotograma = false;
  }

  /* BARRA DE ESTADO DE SAFARI 26 (iPhone)
     La franja invisible .barra-estado (ver el CSS, apartado 6) da el color de
     la barra de estado: clara si la cabecera es sólida (blanca) y tinta si es
     transparente sobre la portada o si el menú móvil (en tinta) está abierto.
     Safari no siempre se da cuenta de que ha cambiado un background-color.
     Lo que sí le hace volver a mirar el color es que cambie el content de
     <meta name="theme-color">: se le añade "fe" durante un fotograma y luego
     se le devuelve su valor. Para Chrome en Android, que sí usa ese color,
     "#12141Afe" es casi el mismo (tinta con un 99,6 % de opacidad) y solo
     dura un fotograma: no se nota. Solo se hace cuando el color cambia. */
  const $barraEstado = $('.barra-estado');
  const metaColor = document.querySelector('meta[name="theme-color"]');
  const colorTema = metaColor ? metaColor.getAttribute('content') : '';

  function actualizarBarraEstado() {
    const clara = $cabecera.hasClass('cabecera--solida') && !$body.hasClass('menu-abierto');
    if (!$barraEstado.length || $barraEstado.hasClass('barra-estado--clara') === clara) {
      return; // no hay franja o ya tiene ese color
    }
    $barraEstado.toggleClass('barra-estado--clara', clara);
    if (metaColor) {
      window.requestAnimationFrame(function () {
        metaColor.setAttribute('content', colorTema + 'fe');
        window.requestAnimationFrame(function () {
          metaColor.setAttribute('content', colorTema);
        });
      });
    }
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
    actualizarBarraEstado(); // con el menú en tinta, la barra de estado también
    $botonMenu.attr({ 'aria-expanded': 'true', 'aria-label': 'Cerrar el menú' });
    // Llevamos el foco al primer enlace para poder seguir con el teclado
    $enlacesMenu.first().trigger('focus');
  }

  function cerrarMenu() {
    $body.removeClass('menu-abierto');
    actualizarBarraEstado();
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

  /* 6. CONTADORES ESCRITOS EN EL HTML -----------------------------------------
     Un bloque con el atributo data-contadores (p. ej. las cifras de Nosotros)
     cuenta solo, sin JavaScript propio de la página. La ficha de coche no lo
     lleva: sus valores llegan del JSON y js/coche.js llama a contar() después. */
  $('[data-contadores]').each(function () {
    NoctuaAnimaciones.contar(this);
  });

  /* 7. CARRUSELES ESCRITOS EN EL HTML -----------------------------------------
     Los que ya tienen sus tarjetas en el HTML (p. ej. los pasos de "Cómo
     trabajamos" o el equipo) se preparan aquí. Los que se rellenan con el
     JSON están vacíos todavía: los prepara el JS de su página al llegar los datos. */
  $('.carrusel').each(function () {
    if ($(this).children().length) {
      NoctuaCarrusel.preparar(this);
    }
  });

  /* 8. PLEGABLES ESCRITOS EN EL HTML (p. ej. el acordeón del pie) --------------- */
  $('[data-plegable]').each(function () {
    NoctuaPlegable.preparar(this);
  });

  /* 9. ACORDEÓN DE LOS TEXTOS LEGALES (Aviso legal y Privacidad) --------------
     En el móvil, cada apartado se pliega bajo su título: se ven los 7 u 8
     títulos de un vistazo y se abre solo el que interesa. En tablet y
     escritorio el texto se lee seguido, como siempre (lo asegura el CSS).
     Se monta aquí, y no en el HTML, para no tocar los textos ya revisados:
     el JS solo envuelve en un <div> los párrafos que hay entre un <h2> y el
     siguiente, y pone dentro del <h2> un botón con el mismo texto.
     El botón solo se ve en el móvil; el <span> con el título, desde tablet. */
  $('.legal__texto > h2').each(function (i) {
    const $titulo = $(this);
    const texto = $titulo.text();
    const id = 'apartado-' + (i + 1);

    // Todo lo que hay hasta el siguiente título (o hasta el "Consulta también")
    $titulo.nextUntil('h2, .legal__relacionado')
      .wrapAll('<div class="legal__panel" id="' + id + '"></div>');

    const $boton = $('<button type="button" class="legal__desplegar con-flecha d-md-none" aria-expanded="false"></button>')
      .attr('aria-controls', id)
      .text(texto);
    $titulo.empty().append($boton, $('<span class="d-none d-md-inline"></span>').text(texto));
    NoctuaPlegable.preparar($boton);
  });

  // Si la dirección apunta a un apartado (p. ej. privacidad.html#cookies),
  // ese apartado se abre: si no, se llegaría a un título con el texto plegado
  function abrirApartadoDeLaDireccion() {
    const destino = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    const $boton = $(destino).filter('.legal__texto > h2').find('.legal__desplegar');
    if ($boton.attr('aria-expanded') === 'false') {
      $boton.trigger('click');
    }
  }
  abrirApartadoDeLaDireccion();
  $(window).on('hashchange', abrirApartadoDeLaDireccion);

  /* 10. BOTÓN "VOLVER ARRIBA" (móvil y tablet) --------------------------------
     Aparece cuando se han bajado más de dos pantallas: antes no hace falta.
     Se crea aquí para no repetirlo en las 12 páginas. Las clases d-lg-none
     lo ocultan en escritorio, donde la página no cambia.
     Se muestra y oculta con una clase (el CSS anima opacity y transform). */
  const $arriba = $('<button type="button" class="volver-arriba d-lg-none" aria-label="Volver arriba"></button>')
    .appendTo('body');
  let arribaVisible = false;
  let arribaPendiente = false;

  function revisarArriba() {
    arribaPendiente = false;
    const ver = $(window).scrollTop() > window.innerHeight * 2;
    if (ver !== arribaVisible) {
      arribaVisible = ver;
      $arriba.toggleClass('volver-arriba--visible', ver);
    }
  }
  // Como en el carrusel, el scroll se atiende como mucho una vez por fotograma
  $(window).on('scroll resize', function () {
    if (!arribaPendiente) {
      arribaPendiente = true;
      window.requestAnimationFrame(revisarArriba);
    }
  });
  revisarArriba();

  $arriba.on('click', function () {
    const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: menosMovimiento ? 'auto' : 'smooth' });
    // El botón se oculta al llegar arriba: el foco pasa al logo, que es lo
    // primero de la página, para que quien usa el teclado no lo pierda
    const logo = $('.cabecera .marca').get(0);
    if (logo) {
      logo.focus({ preventScroll: true });
    }
  });
});
