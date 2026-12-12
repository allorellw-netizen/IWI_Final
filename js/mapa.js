/* ==========================================================================
   Noctua Automóviles · Mapa del barrio (Contacto) con jQuery
   El dibujo es un SVG que genera tools/generar-mapa.js con los datos de
   OpenStreetMap y que va escrito dentro de contacto.html (sin peticiones).
   Este archivo le da vida:
   - zoom (+ y −) y "Centrar en Noctua", con transform y transición;
   - mover el mapa: arrastrando con el ratón, con las flechas del teclado o
     con los botones de dirección (en el móvil, el dedo sigue moviendo la página);
   - leyenda que enciende y apaga las capas (Noctua, Metro, Ruta);
   - blips: botones encima del mapa que abren una tarjeta con sus datos;
   - escala que se ajusta al zoom.

   Cómo funciona el zoom
   El dibujo está en metros. Para verlo en la pantalla se usa una sola
   fórmula:  pantalla = metros × zoom + desplazamiento
   - zoom: píxeles por metro (1,5 = cada metro ocupa 1,5 px);
   - desplazamiento (x, y): dónde cae en la pantalla la esquina del mapa.
   El grupo del dibujo (.mapa__mundo) recibe transform: translate(x, y)
   scale(zoom), y el navegador lo redibuja sin recalcular la página.
   Los rótulos y los blips no se escalan (tendrían letras gigantes o
   diminutas): se colocan en el punto que da la misma fórmula con un
   translate. Todos llevan la misma transición, así que van juntos.
   ========================================================================== */

$(function () {
  'use strict';

  const $mapa = $('[data-mapa]');
  const $svg = $mapa.find('.mapa__svg');
  if (!$mapa.length || !$svg.length) {
    return;
  }

  const $visor = $mapa.find('.mapa__visor');
  const $mundo = $svg.find('.mapa__mundo');
  const ANCHO = Number($svg.attr('data-ancho')); // tamaño del dibujo, en metros
  const ALTO = Number($svg.attr('data-alto'));
  const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ZOOM_MAXIMO = 4;      // 4 px por metro: se ve una manzana entera
  const FACTOR_ZOOM = 1.5;    // cada pulsación de + o − acerca o aleja un 50 %
  const PASO = 90;            // píxeles que se mueve el mapa con cada flecha
  const ZOOM_ROTULOS = 0.9;   // por debajo, solo se ven los rótulos principales
  const DIRECCION_OSM = 'https://www.openstreetmap.org/?mlat=40.42372&mlon=-3.68081#map=19/40.42372/-3.68081';

  let ancho = 0;   // tamaño del mapa en la pantalla, en píxeles
  let alto = 0;
  let zoom = 1;
  let x = 0;
  let y = 0;


  /* 1. DATOS DEL SVG ---------------------------------------------------------
     El generador deja en cada rótulo y en cada blip fijo su posición en
     metros (data-x, data-y). Se leen una vez y se guardan en arrays. */
  const rotulos = $svg.find('.rotulo').map(function () {
    return {
      elemento: this,
      x: Number($(this).attr('data-x')),
      y: Number($(this).attr('data-y')),
      angulo: Number($(this).attr('data-angulo'))
    };
  }).get();

  let noctua = null;
  const metros = [];
  $svg.find('.blip-fijo').each(function () {
    const $fijo = $(this);
    const dato = { x: Number($fijo.attr('data-x')), y: Number($fijo.attr('data-y')) };
    if ($fijo.attr('data-tipo') === 'noctua') {
      noctua = dato;
    } else {
      metros.push($.extend(dato, {
        id: $fijo.attr('data-id'),
        nombre: $fijo.attr('data-nombre'),
        lineas: $fijo.attr('data-lineas').split(' '),
        metros: Number($fijo.attr('data-metros')),
        minutos: Number($fijo.attr('data-minutos')),
        ruta: $fijo.is('[data-ruta]')
      }));
    }
  });


  /* 2. PIEZAS QUE CREA ESTE ARCHIVO ------------------------------------------
     Solo tienen sentido con JavaScript, así que no están en el HTML. */

  // El visor se puede enfocar con el tabulador; la ayuda explica las teclas
  const $ayuda = $('<p>', { id: 'mapa-ayuda', class: 'visually-hidden' })
    .text('Usa las flechas para mover el mapa y las teclas + y − para acercarlo o alejarlo.');
  $visor.attr({ tabindex: '0', role: 'group', 'aria-label': 'Mapa del barrio', 'aria-describedby': 'mapa-ayuda' })
    .before($ayuda);

  // Iconos (SVG propios). La lechuza es la del logo de Noctua, simplificada.
  const ICONOS = {
    mas: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>',
    menos: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14"/></svg>',
    centrar: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
    flecha: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6"/></svg>',
    lechuza: '<svg class="blip__lechuza" viewBox="2 7 60 50" aria-hidden="true" focusable="false">' +
      '<path d="M4 9C15 21 24 24 32 31 40 24 49 21 60 9M29.5 50l2.5 5.5 2.5-5.5"/>' +
      '<circle cx="19" cy="38" r="10.5"/><circle cx="45" cy="38" r="10.5"/></svg>'
  };

  function boton(clase, etiqueta, contenido) {
    return $('<button>', { type: 'button', class: 'mapa__boton ' + clase, 'aria-label': etiqueta }).html(contenido);
  }

  // Leyenda: cada capa es un botón con aria-pressed (encendido o apagado)
  const $leyenda = $('<div>', { class: 'mapa__leyenda', role: 'group', 'aria-label': 'Capas del mapa' });
  [['noctua', 'Noctua', ''], ['metro', 'Metro', 'M'], ['ruta', 'Ruta', '']].forEach(function (capa) {
    $('<button>', { type: 'button', class: 'mapa__capa', 'aria-pressed': 'true', 'data-capa': capa[0] })
      .append($('<span>', { class: 'mapa__muestra mapa__muestra--' + capa[0], 'aria-hidden': 'true' }).text(capa[2]))
      .append(document.createTextNode(capa[1]))
      .appendTo($leyenda);
  });

  // Zoom y "Centrar en Noctua"
  const $acercar = boton('mapa__boton--acercar', 'Acercar', ICONOS.mas);
  const $alejar = boton('mapa__boton--alejar', 'Alejar', ICONOS.menos);
  const $centrar = boton('mapa__boton--centrar', 'Centrar en Noctua', ICONOS.centrar)
    .append($('<span>', { class: 'mapa__boton-texto', 'aria-hidden': 'true' }).text('Centrar en Noctua'));
  const $controles = $('<div>', { class: 'mapa__controles' }).append($acercar, $alejar, $centrar);

  /* Flechas: mueven el mapa sin arrastrar. Hacen falta en las pantallas
     táctiles (el dedo mueve la página) y para quien no puede arrastrar. */
  const $flechas = $('<div>', { class: 'mapa__flechas', role: 'group', 'aria-label': 'Mover el mapa' });
  [['norte', 'Ver más al norte', 0], ['oeste', 'Ver más al oeste', -90], ['este', 'Ver más al este', 90],
    ['sur', 'Ver más al sur', 180]].forEach(function (flecha) {
    boton('', flecha[1], ICONOS.flecha)
      .attr('data-mover', flecha[0])
      .find('svg').css('transform', 'rotate(' + flecha[2] + 'deg)').end()
      .appendTo($flechas);
  });

  /* Blips: botones HTML colocados encima del dibujo. No pueden ir dentro del
     SVG porque el SVG es una imagen (role="img") y lo que va dentro no se
     puede pulsar con el teclado ni lo anuncia el lector de pantalla. */
  const $capaBlips = $('<div>', { class: 'mapa__blips' });
  const blips = [];

  /* contenido: lo que va dentro del botón. etiqueta: solo para el blip de
     Noctua, que no tiene texto (solo el dibujo de la lechuza). Los de metro
     llevan el nombre dentro, como texto oculto. */
  function anadirBlip(dato, tipo, contenido, etiqueta) {
    const atributos = {
      type: 'button',
      class: 'blip__boton',
      'aria-expanded': 'false',
      'aria-controls': 'mapa-tarjeta'
    };
    if (etiqueta) {
      atributos['aria-label'] = etiqueta;
    }
    const $boton = $('<button>', atributos).append(contenido);
    const $blip = $('<div>', { class: 'blip blip--' + tipo }).append($boton).appendTo($capaBlips);
    const blip = $.extend({ tipo: tipo, $blip: $blip, $boton: $boton }, dato);
    $boton.data('blip', blip);
    blips.push(blip);
  }

  // "Línea 4", "Líneas 2 y 9"
  function textoLineas(lineas) {
    if (lineas.length === 1) {
      return 'Línea ' + lineas[0];
    }
    return 'Líneas ' + lineas.slice(0, -1).join(', ') + ' y ' + lineas[lineas.length - 1];
  }

  /* Primero los metros: así Noctua queda encima si dos blips se tocan.
     El nombre accesible sale del texto oculto ("Metro Velázquez, línea 4"),
     no de un aria-label: así contiene lo que se ve (regla de axe
     "label-content-name-mismatch"). La "M" y las líneas se ocultan al lector
     de pantalla porque ya están en ese texto. */
  metros.forEach(function (metro) {
    anadirBlip(metro, 'metro', [
      $('<span>', { class: 'visually-hidden' })
        .text('Metro ' + metro.nombre + ', ' + textoLineas(metro.lineas).toLowerCase()),
      $('<span>', { class: 'blip__m', 'aria-hidden': 'true' }).text('M'),
      $('<span>', { class: 'blip__lineas', 'aria-hidden': 'true' }).text(metro.lineas.join(' · '))
    ]);
  });
  if (noctua) {
    anadirBlip(noctua, 'noctua', ICONOS.lechuza, 'Noctua Automóviles');
  }

  // Tarjeta (una sola, que cambia de contenido). Es un diálogo no modal.
  const $tarjeta = $('<div>', {
    class: 'mapa__tarjeta',
    id: 'mapa-tarjeta',
    role: 'dialog',
    'aria-labelledby': 'mapa-tarjeta-titulo',
    tabindex: '-1',
    hidden: true
  });

  $mapa.append($capaBlips, $leyenda, $controles, $flechas, $tarjeta);
  $mapa.addClass('mapa--activo');


  /* 3. ZOOM Y DESPLAZAMIENTO -------------------------------------------------- */

  // El zoom mínimo hace que el dibujo cubra siempre todo el marco (sin huecos)
  function zoomMinimo() {
    return Math.max(ancho / ANCHO, alto / ALTO);
  }

  /* Al abrir y al centrar: Noctua en el centro y, a su alrededor, las
     estaciones que tienen ruta, con 90 px de margen para que no queden
     debajo de los botones. Sin pasar de 1,4 px por metro en pantallas grandes. */
  function zoomInicial() {
    let lejosX = 1;
    let lejosY = 1;
    metros.forEach(function (metro) {
      if (metro.ruta) {
        lejosX = Math.max(lejosX, Math.abs(metro.x - noctua.x));
        lejosY = Math.max(lejosY, Math.abs(metro.y - noctua.y));
      }
    });
    const cabe = Math.min((ancho / 2 - 90) / lejosX, (alto / 2 - 90) / lejosY);
    return Math.min(ZOOM_MAXIMO, Math.max(zoomMinimo(), Math.min(cabe, 1.4)));
  }

  // Que el mapa no se salga del marco
  function limitar() {
    zoom = Math.min(ZOOM_MAXIMO, Math.max(zoomMinimo(), zoom));
    x = Math.min(0, Math.max(ancho - ANCHO * zoom, x));
    y = Math.min(0, Math.max(alto - ALTO * zoom, y));
  }

  // Pone el punto (en metros) en el centro del marco
  function centrarEn(punto) {
    x = ancho / 2 - punto.x * zoom;
    y = alto / 2 - punto.y * zoom;
  }

  /* Escala: una barra de 100 m. Si con el zoom sería muy corta o muy larga,
     se cambia a 50, 200 o 500 m. */
  const $barra = $mapa.find('.mapa__escala-barra');
  const $textoEscala = $mapa.find('.mapa__escala-texto');
  function actualizarEscala() {
    let metrosBarra = 100;
    if (100 * zoom > 170) {
      metrosBarra = 50;
    } else if (100 * zoom < 45) {
      metrosBarra = 200 * zoom < 45 ? 500 : 200;
    }
    $barra.css('width', Math.round(metrosBarra * zoom) + 'px');
    $textoEscala.text(metrosBarra + ' m');
  }

  /* Aplica zoom, x e y a todo. Con animar = false (al arrastrar, al cambiar
     el tamaño de la ventana) no hay transición: el mapa sigue al ratón. */
  function aplicar(animar) {
    limitar();
    $mapa.toggleClass('mapa--sin-transicion', !animar);
    $mundo.css('transform', 'translate(' + x + 'px, ' + y + 'px) scale(' + zoom + ')');
    rotulos.forEach(function (r) {
      r.elemento.style.transform = 'translate(' + (r.x * zoom + x) + 'px, ' + (r.y * zoom + y) + 'px)' +
        (r.angulo ? ' rotate(' + r.angulo + 'deg)' : '');
    });
    blips.forEach(function (b) {
      b.$blip.css('transform', 'translate(' + (b.x * zoom + x) + 'px, ' + (b.y * zoom + y) + 'px)');
    });
    actualizarEscala();
    $mapa.toggleClass('mapa--lejos', zoom < ZOOM_ROTULOS);
    // aria-disabled y no disabled: un botón con disabled pierde el foco
    $acercar.attr('aria-disabled', String(zoom >= ZOOM_MAXIMO - 0.001));
    $alejar.attr('aria-disabled', String(zoom <= zoomMinimo() + 0.001));
  }

  // Acerca o aleja manteniendo quieto el punto de la pantalla (cx, cy)
  function cambiarZoom(factor, cx, cy) {
    if (cx === undefined) {
      cx = ancho / 2;
      cy = alto / 2;
    }
    const mx = (cx - x) / zoom; // el punto, en metros
    const my = (cy - y) / zoom;
    zoom = Math.min(ZOOM_MAXIMO, Math.max(zoomMinimo(), zoom * factor));
    x = cx - mx * zoom;
    y = cy - my * zoom;
    aplicar(true);
  }

  function mover(dx, dy) {
    x += dx;
    y += dy;
    aplicar(true);
  }

  function centrarEnNoctua() {
    zoom = zoomInicial();
    centrarEn(noctua);
    aplicar(true);
  }

  /* Tamaño del marco. El viewBox del SVG pasa a medir lo mismo que el marco
     en píxeles: así 1 unidad del SVG = 1 px y la fórmula es directa.
     Al cambiar el tamaño de la ventana, el centro de la vista no se mueve. */
  function medir(primeraVez) {
    const centro = primeraVez ? null : { x: (ancho / 2 - x) / zoom, y: (alto / 2 - y) / zoom };
    ancho = $visor.width();
    alto = $visor.height();
    $svg.attr({ viewBox: '0 0 ' + ancho + ' ' + alto, preserveAspectRatio: 'xMinYMin meet' });
    if (primeraVez) {
      zoom = zoomInicial();
      centrarEn(noctua);
    } else {
      zoom = Math.max(zoom, zoomMinimo());
      centrarEn(centro);
    }
    aplicar(false);
  }
  medir(true);

  let esperandoMedida = false;
  $(window).on('resize', function () {
    if (!esperandoMedida) {
      esperandoMedida = true;
      window.requestAnimationFrame(function () {
        esperandoMedida = false;
        medir(false);
      });
    }
  });


  /* 4. BOTONES ---------------------------------------------------------------- */

  $acercar.on('click', function () {
    if ($(this).attr('aria-disabled') !== 'true') {
      cambiarZoom(FACTOR_ZOOM);
    }
  });
  $alejar.on('click', function () {
    if ($(this).attr('aria-disabled') !== 'true') {
      cambiarZoom(1 / FACTOR_ZOOM);
    }
  });
  $centrar.on('click', centrarEnNoctua);

  // Ver más al norte = el dibujo baja (y aumenta), y así con las demás
  const DIRECCIONES = { norte: [0, 1], sur: [0, -1], oeste: [1, 0], este: [-1, 0] };
  $flechas.on('click', '[data-mover]', function () {
    const d = DIRECCIONES[$(this).attr('data-mover')];
    mover(d[0] * PASO, d[1] * PASO);
  });


  /* 5. TECLADO (con el foco en el mapa) ------------------------------------- */

  $visor.on('keydown', function (evento) {
    const teclas = {
      ArrowUp: DIRECCIONES.norte,
      ArrowDown: DIRECCIONES.sur,
      ArrowLeft: DIRECCIONES.oeste,
      ArrowRight: DIRECCIONES.este
    };
    if (teclas[evento.key]) {
      mover(teclas[evento.key][0] * PASO, teclas[evento.key][1] * PASO);
      evento.preventDefault(); // que la página no se desplace a la vez
    } else if (evento.key === '+' || evento.key === '=') {
      cambiarZoom(FACTOR_ZOOM);
      evento.preventDefault();
    } else if (evento.key === '-' || evento.key === '_') {
      cambiarZoom(1 / FACTOR_ZOOM);
      evento.preventDefault();
    }
  });


  /* 6. ARRASTRAR CON EL RATÓN ----------------------------------------------
     Eventos de puntero (pointer events). Solo se arrastra con el ratón: con
     el dedo (pointerType "touch") no se hace nada y la página se desplaza
     como siempre. setPointerCapture hace que el mapa siga recibiendo el
     movimiento aunque el ratón salga del marco. */
  let arrastre = null;
  let pendiente = false;

  $visor.on('pointerdown', function (evento) {
    const original = evento.originalEvent;
    if (original.pointerType !== 'mouse' || original.button !== 0) {
      return;
    }
    arrastre = { inicioX: original.clientX, inicioY: original.clientY, x: x, y: y, movido: false };
    this.setPointerCapture(original.pointerId);
    this.focus({ preventScroll: true }); // para poder seguir con las flechas
  });

  $visor.on('pointermove', function (evento) {
    if (!arrastre) {
      return;
    }
    const original = evento.originalEvent;
    const dx = original.clientX - arrastre.inicioX;
    const dy = original.clientY - arrastre.inicioY;
    // Menos de 4 px es un clic, no un arrastre
    if (!arrastre.movido && Math.abs(dx) + Math.abs(dy) < 4) {
      return;
    }
    if (!arrastre.movido) {
      arrastre.movido = true;
      $mapa.addClass('mapa--arrastrando');
    }
    x = arrastre.x + dx;
    y = arrastre.y + dy;
    // Como mucho una actualización por fotograma
    if (!pendiente) {
      pendiente = true;
      window.requestAnimationFrame(function () {
        pendiente = false;
        aplicar(false);
      });
    }
  });

  $visor.on('pointerup pointercancel', function () {
    if (!arrastre) {
      return;
    }
    // Un clic sin arrastrar en el mapa cierra la tarjeta
    if (!arrastre.movido) {
      cerrarTarjeta(false);
    }
    arrastre = null;
    $mapa.removeClass('mapa--arrastrando');
  });

  // Que el navegador no intente arrastrar el SVG como si fuera una imagen
  $visor.on('dragstart', function (evento) {
    evento.preventDefault();
  });


  /* 7. LEYENDA: ENCENDER Y APAGAR CAPAS ------------------------------------- */

  $leyenda.on('click', '.mapa__capa', function () {
    const $capa = $(this);
    const encendida = $capa.attr('aria-pressed') !== 'true';
    $capa.attr('aria-pressed', String(encendida));
    $mapa.toggleClass('mapa--sin-' + $capa.attr('data-capa'), !encendida);
    // Si se apaga la capa del blip abierto, su tarjeta se cierra
    const abierto = $tarjeta.data('blip');
    if (!encendida && abierto && abierto.tipo === $capa.attr('data-capa')) {
      cerrarTarjeta(false);
    }
  });


  /* 8. TARJETAS DE LOS BLIPS ------------------------------------------------- */

  function rellenarTarjeta(blip) {
    $tarjeta.empty();
    $('<button>', { type: 'button', class: 'mapa__cerrar', 'aria-label': 'Cerrar' })
      .html('<span aria-hidden="true">×</span>')
      .appendTo($tarjeta);

    if (blip.tipo === 'noctua') {
      $('<p>', { class: 'mapa__tarjeta-tipo' }).text('Concesionario').appendTo($tarjeta);
      $('<h3>', { class: 'mapa__tarjeta-titulo', id: 'mapa-tarjeta-titulo' }).text('Noctua Automóviles').appendTo($tarjeta);
      $('<p>').text('Calle de Jorge Juan, 47, 28001 Madrid').appendTo($tarjeta);
      // El mismo horario que "Visítanos"
      const $horario = $('<dl>', { class: 'mapa__tarjeta-datos' }).appendTo($tarjeta);
      [['Lunes a viernes', '10:00 a 20:00'], ['Sábados', '10:00 a 14:00'], ['Domingos', 'con cita previa']]
        .forEach(function (fila) {
          $('<div>').append($('<dt>').text(fila[0])).append($('<dd>').text(fila[1])).appendTo($horario);
        });
      $('<a>', { href: DIRECCION_OSM, target: '_blank', rel: 'noopener' })
        .text('Abrir en OpenStreetMap')
        .append($('<span>', { class: 'visually-hidden' }).text(' (se abre en otra pestaña)'))
        .appendTo($tarjeta);
    } else {
      $('<p>', { class: 'mapa__tarjeta-tipo' }).text('Metro').appendTo($tarjeta);
      $('<h3>', { class: 'mapa__tarjeta-titulo', id: 'mapa-tarjeta-titulo' }).text(blip.nombre).appendTo($tarjeta);
      $('<p>').text(textoLineas(blip.lineas)).appendTo($tarjeta);
      /* Minutos andando: la longitud de la ruta entre 80 m por minuto (los
         calcula el generador con el camino más corto por las calles) */
      const minutos = blip.minutos === 1 ? '1 minuto' : blip.minutos + ' minutos';
      $('<p>', { class: 'mb-0' })
        .text(minutos + ' andando hasta la puerta (unos ' + Math.round(blip.metros / 10) * 10 + ' m).')
        .appendTo($tarjeta);
    }
  }

  function abrirTarjeta(blip) {
    const anterior = $tarjeta.data('blip');
    if (anterior) {
      anterior.$boton.attr('aria-expanded', 'false');
    }
    rellenarTarjeta(blip);
    $tarjeta.data('blip', blip).prop('hidden', false);
    $mapa.addClass('mapa--con-tarjeta');
    blip.$boton.attr('aria-expanded', 'true');
    // El foco pasa a la tarjeta: el lector de pantalla la lee entera
    $tarjeta.trigger('focus');
  }

  // devolverFoco: al cerrar con el botón o con Escape, el foco vuelve al blip
  function cerrarTarjeta(devolverFoco) {
    const blip = $tarjeta.data('blip');
    if (!blip) {
      return;
    }
    $tarjeta.prop('hidden', true).removeData('blip');
    $mapa.removeClass('mapa--con-tarjeta');
    blip.$boton.attr('aria-expanded', 'false');
    if (devolverFoco) {
      blip.$boton.trigger('focus');
    }
  }

  // Se abre al pulsar (con ratón, dedo o teclado), no al pasar por encima
  $capaBlips.on('click', '.blip__boton', function () {
    const blip = $(this).data('blip');
    if ($tarjeta.data('blip') === blip) {
      cerrarTarjeta(false);
    } else {
      abrirTarjeta(blip);
    }
  });

  /* Si se llega con el tabulador a un blip que está fuera de la vista, el
     mapa se mueve hasta él (si no, el foco quedaría escondido) */
  $capaBlips.on('focus', '.blip__boton', function () {
    const blip = $(this).data('blip');
    const px = blip.x * zoom + x;
    const py = blip.y * zoom + y;
    if (px < 40 || px > ancho - 40 || py < 40 || py > alto - 40) {
      centrarEn(blip);
      aplicar(true);
    }
  });

  $tarjeta.on('click', '.mapa__cerrar', function () {
    cerrarTarjeta(true);
  });

  // Escape cierra la tarjeta desde cualquier parte del mapa
  $mapa.on('keydown', function (evento) {
    if (evento.key === 'Escape' && $tarjeta.data('blip')) {
      cerrarTarjeta(true);
    }
  });
});
