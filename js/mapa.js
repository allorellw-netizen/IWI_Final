/* ==========================================================================
   Noctua Automóviles · Mapa del barrio (Contacto) con jQuery
   El dibujo es un SVG que genera tools/generar-mapa.js con los datos de
   OpenStreetMap y que va escrito dentro de contacto.html (sin peticiones).
   Este archivo le da vida:
   - zoom (+ y −) y "Centrar en Noctua", con transform y transición;
   - mover el mapa: arrastrando con el ratón o con un dedo, con las flechas
     del teclado o con los botones de dirección; y pellizcar con dos dedos
     para acercarlo o alejarlo;
   - leyenda que enciende y apaga las capas (Noctua, Metro, Ruta);
   - blips: botones encima del mapa que abren una tarjeta con sus datos;
   - escala que se ajusta al zoom;
   - Madrid entero: cuando el mapa está a punto de verse, carga el dibujo de
     todo lo que queda dentro de la M-30 y lo pone en lugar del barrio
     (apartado 9).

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
   Con el zoom también cambia lo que se ve: de lejos, solo las calles
   grandes; los rótulos, según su tipo (ver NIVELES_ROTULOS).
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
  // Tamaño del dibujo, en metros (cambia al cargar el mapa de Madrid)
  let ANCHO = Number($svg.attr('data-ancho'));
  let ALTO = Number($svg.attr('data-alto'));
  const menosMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ZOOM_MAXIMO = 4;      // 4 px por metro: se ve una manzana entera
  const FACTOR_ZOOM = 1.5;    // cada pulsación de + o − acerca o aleja un 50 %
  const PASO = 90;            // píxeles que se mueve el mapa con cada flecha
  const ZOOM_ROTULOS = 0.9;   // por debajo, solo se ven los rótulos principales
  const ZOOM_CALLES = 0.3;    // por debajo, solo las calles grandes (mapa de Madrid)
  const DIRECCION_OSM = 'https://www.openstreetmap.org/?mlat=40.42372&mlon=-3.68081#map=19/40.42372/-3.68081';

  let ancho = 0;   // tamaño del mapa en la pantalla, en píxeles
  let alto = 0;
  let zoom = 1;
  let x = 0;
  let y = 0;
  let gesto = null;   // el gesto en curso: { tipo: 'arrastre' } o { tipo: 'pellizco' } (apartado 6)


  /* 1. DATOS DEL SVG ---------------------------------------------------------
     El generador deja en cada rótulo y en cada blip fijo su posición en
     metros (data-x, data-y). Se leen una vez y se guardan en arrays.
     desde y hasta: entre qué zooms se ve el rótulo. Los del barrio, siempre
     (los que no son principales los oculta el CSS al alejarse). */
  let rotulos = $svg.find('.rotulo').map(function () {
    return {
      elemento: this,
      visible: true,
      x: Number($(this).attr('data-x')),
      y: Number($(this).attr('data-y')),
      angulo: Number($(this).attr('data-angulo')),
      desde: 0,
      hasta: Infinity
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
    .text('Arrastra el mapa para moverlo y pellízcalo con dos dedos para acercarlo o alejarlo. ' +
      'Con el teclado, las flechas lo mueven y las teclas + y − lo acercan y lo alejan.');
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

  /* Flechas: mueven el mapa sin arrastrar. Sirven a quien no puede arrastrar
     ni pellizcar (pauta WCAG 2.5.7) y a quien prefiere tocar un botón. */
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

  /* Los rótulos pasan a su propia capa: otro <svg>, encima del dibujo y sin
     zoom. Así no se estiran con la imagen del dibujo durante la animación
     del zoom (ver «El dibujo y la vista provisional», en el apartado 3). */
  $(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
    .attr({ class: 'mapa__capa-rotulos', 'aria-hidden': 'true', focusable: 'false' })
    .append($svg.find('.mapa__rotulos'))
    .insertAfter($svg);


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

  /* Escala: una barra de 100 m. Si con el zoom sería muy larga, se cambia a
     50 m; si sería muy corta, a 200 m, 500 m, 1 km, 2 km… (la primera que
     mida al menos 45 px). */
  const $barra = $mapa.find('.mapa__escala-barra');
  const $textoEscala = $mapa.find('.mapa__escala-texto');
  const ESCALAS = [100, 200, 500, 1000, 2000, 5000];
  function actualizarEscala() {
    let metrosBarra = 100 * zoom > 170 ? 50 : ESCALAS[ESCALAS.length - 1];
    if (metrosBarra !== 50) {
      metrosBarra = ESCALAS.filter(function (m) { return m * zoom >= 45; })[0] || metrosBarra;
    }
    $barra.css('width', Math.round(metrosBarra * zoom) + 'px');
    $textoEscala.text(metrosBarra < 1000 ? metrosBarra + ' m' : metrosBarra / 1000 + ' km');
  }

  /* Rótulos: solo se colocan los que caen dentro del marco (con margen,
     porque son anchos) y tocan con este zoom. Los demás, con display: none,
     ni se dibujan. En el mapa de Madrid hay más de 1500: así cada fotograma
     solo mueve los que se ven. Los del mapa de Madrid se crean la primera
     vez que se ven (crearRotulo, en el apartado 9).
     Si un rótulo aparece mientras el mapa se anima, espera a que el dibujo
     llegue para no adelantarse (.rotulo--espera en css/estilos.css). */
  const MARGEN_ROTULOS = 250;
  function colocarRotulos(animar) {
    rotulos.forEach(function (r) {
      const px = r.x * zoom + x;
      const py = r.y * zoom + y;
      const toca = zoom >= r.desde && zoom < r.hasta &&
        px > -MARGEN_ROTULOS && px < ancho + MARGEN_ROTULOS && py > -MARGEN_ROTULOS && py < alto + MARGEN_ROTULOS;
      if (!toca) {
        if (r.visible) {
          r.elemento.style.display = 'none';
          r.visible = false;
        }
        return;
      }
      if (!r.elemento) {
        r.elemento = crearRotulo(r);
      }
      if (!r.visible) {
        r.elemento.style.display = '';
        r.elemento.classList.toggle('rotulo--espera', animar && !menosMovimiento);
        r.visible = true;
      }
      r.elemento.style.transform = 'translate(' + (px + (r.separacion || 0)) + 'px, ' + py + 'px)' +
        (r.angulo ? ' rotate(' + r.angulo + 'deg)' : '');
    });
  }

  /* EL DIBUJO Y LA VISTA PROVISIONAL
     Al arrastrar, el navegador vuelve a pintar el dibujo en cada fotograma,
     pero va rápido: las calles ya están calculadas a ese tamaño. Al cambiar
     el zoom, en cambio, tendría que recalcular el trazo de cada calle en cada
     fotograma de la animación, y con Madrid entero en la pantalla son miles
     (iba a tirones). Por eso el zoom se hace en dos pasos, como en las
     aplicaciones de mapas:
     1. Durante la animación (o mientras se pellizca), el dibujo no cambia:
        se escala la imagen que ya está pintada, con un transform en el <svg>
        (.mapa__svg tiene will-change: transform, así que lo hace la tarjeta
        gráfica). La cuenta: si el dibujo está pintado con (base.x, base.y,
        base.zoom), el punto de la pantalla s pasa a s × k + t, con
        k = zoom / base.zoom y t = (x, y) − (base.x, base.y) × k.
     2. Al terminar (fijar), se pinta el dibujo con el zoom nuevo y se quita
        el transform del <svg>, las dos cosas a la vez: una sola vez.
     Los rótulos van en otra capa (ver más abajo) y los blips son HTML: se
     mueven con su propia transición, que sigue la misma curva, así que van
     pegados al dibujo durante toda la animación. */
  let base = null;            // { x, y, zoom, ancho, alto } con los que está pintado el dibujo
  let temporizadorFijar = null;
  const DURACION_ZOOM = 450;  // ms: la de --mapa-transicion en el CSS

  /* Al fijar cambia también lo que depende del zoom:
     - --mapa-zoom, para que la ruta tenga siempre el mismo grosor en la
       pantalla. Solo en el grupo de las rutas: en .mapa obligaría a
       recalcular el estilo de todo el dibujo (miles de calles).
     - Las clases de los niveles de detalle (ver el CSS). */
  function fijar() {
    window.clearTimeout(temporizadorFijar);
    temporizadorFijar = null;
    $mapa.addClass('mapa--sin-transicion');
    $mundo.css('transform', 'translate(' + x + 'px, ' + y + 'px) scale(' + zoom + ')');
    $svg.css('transform', '');
    if (!base || base.zoom !== zoom || base.ancho !== ancho || base.alto !== alto) {
      $mundo.find('.mapa__rutas').each(function () {
        this.style.setProperty('--mapa-zoom', String(zoom));
      });
      $mapa.toggleClass('mapa--muy-lejos', zoom < ZOOM_CALLES)
        .toggleClass('mapa--lejisimos', zoom < 0.12 && zoom >= 0.07)
        .toggleClass('mapa--madrid-entero', zoom < 0.07)
        // Más de 1 km² (1 000 000 m²) de ciudad en la pantalla: ver .mapa--mucho en el CSS
        .toggleClass('mapa--mucho', ancho * alto / (zoom * zoom) > 1000000);
    }
    base = { x: x, y: y, zoom: zoom, ancho: ancho, alto: alto };
    // Muy lejos no hay blips de metro: si el de la tarjeta abierta se oculta, la tarjeta se cierra
    const abierto = $tarjeta.data('blip');
    if (zoom < ZOOM_CALLES && abierto && abierto.tipo === 'metro') {
      cerrarTarjeta(false);
    }
  }

  function vistaProvisional() {
    const k = zoom / base.zoom;
    $svg.css('transform', 'translate(' + (x - base.x * k) + 'px, ' + (y - base.y * k) + 'px) scale(' + k + ')');
  }

  /* Aplica zoom, x e y a todo. Con animar = false (al arrastrar, al cambiar
     el tamaño de la ventana) no hay transición: el mapa sigue al ratón. */
  function aplicar(animar) {
    limitar();
    $mapa.toggleClass('mapa--sin-transicion', !animar);
    if (base && animar && !menosMovimiento) {
      vistaProvisional();
      window.clearTimeout(temporizadorFijar);
      temporizadorFijar = window.setTimeout(fijar, DURACION_ZOOM + 30);
    } else if (base && gesto && gesto.tipo === 'pellizco') {
      vistaProvisional(); // se fija al soltar
    } else {
      fijar();
    }
    colocarRotulos(animar);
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


  /* 6. ARRASTRAR (RATÓN, DEDO O LÁPIZ) Y PELLIZCAR CON DOS DEDOS -------------
     Eventos de puntero (pointer events): el mismo código sirve para el ratón
     (pointerType "mouse"), el dedo ("touch") y el lápiz ("pen").
     - Un puntero arrastra el mapa. Si se mueve menos de 4 px, es un toque
       (o un clic): en un blip abre su tarjeta y en el mapa la cierra.
     - Dos dedos pellizcan: la distancia entre ellos da el zoom, con los
       mismos límites que los botones + y −, y el punto que queda entre los
       dos dedos no se mueve de debajo de ellos (si se desplazan juntos, el
       mapa los sigue). Si se levanta uno, el otro sigue arrastrando.
     - punteros guarda los punteros que están tocando el mapa: un objeto por
       pointerId, con su posición en el visor. Un tercer dedo no hace nada.
     - En el CSS, touch-action: none en el visor y en los blips: mientras el
       dedo está sobre el mapa, el navegador no desplaza la página ni hace su
       propio zoom. Tocando fuera del mapa, la página se desplaza como siempre.
     - setPointerCapture: el visor sigue recibiendo el movimiento aunque el
       puntero salga del marco. Si el gesto empieza en un blip, no se captura
       hasta que se mueve más de 4 px: así un toque sin mover sigue siendo un
       clic en el blip, y un arrastre que empieza en él mueve el mapa sin
       abrir su tarjeta. */
  const UMBRAL = 4;   // px: por debajo es un toque, no un arrastre
  const punteros = {};
  let pendiente = false;

  // Posición del puntero dentro del visor, en píxeles
  function posicion(original) {
    const caja = $visor[0].getBoundingClientRect();
    return { x: original.clientX - caja.left, y: original.clientY - caja.top };
  }

  function capturar(id) {
    const puntero = punteros[id];
    if (puntero && !puntero.capturado) {
      puntero.capturado = true;
      try {
        $visor[0].setPointerCapture(Number(id));
      } catch (error) {
        // El puntero ya no existe (p. ej. se levantó el dedo): no pasa nada
      }
    }
  }

  // Redibuja como mucho una vez por fotograma
  function dibujarPronto() {
    if (!pendiente) {
      pendiente = true;
      window.requestAnimationFrame(function () {
        pendiente = false;
        aplicar(false);
      });
    }
  }

  function empezarArrastre(id, movido) {
    gesto = { tipo: 'arrastre', id: id, inicioX: punteros[id].x, inicioY: punteros[id].y, x: x, y: y, movido: movido };
  }

  /* Al empezar el pellizco se guardan la distancia entre los dedos, el zoom
     y el punto del mapa (en metros) que hay entre ellos */
  function empezarPellizco() {
    const ids = Object.keys(punteros);
    const a = punteros[ids[0]];
    const b = punteros[ids[1]];
    const medioX = (a.x + b.x) / 2;
    const medioY = (a.y + b.y) / 2;
    gesto = {
      tipo: 'pellizco',
      ids: ids,
      distancia: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      zoom: zoom,
      mx: (medioX - x) / zoom,
      my: (medioY - y) / zoom
    };
    $mapa.addClass('mapa--arrastrando');
  }

  $mapa.on('pointerdown', '.mapa__visor, .blip__boton', function (evento) {
    const original = evento.originalEvent;
    const id = String(original.pointerId);
    // Con el ratón, solo el botón principal; y como mucho dos punteros a la vez
    if ((original.pointerType === 'mouse' && original.button !== 0) || Object.keys(punteros).length >= 2) {
      return;
    }
    const enBlip = $(this).is('.blip__boton');
    punteros[id] = $.extend(posicion(original), { enBlip: enBlip, capturado: false });

    if (Object.keys(punteros).length === 1) {
      empezarArrastre(id, false);
      if (!enBlip) {
        capturar(id);
        if (original.pointerType === 'mouse') {
          $visor[0].focus({ preventScroll: true }); // para poder seguir con las flechas
        }
      }
    } else {
      // Segundo dedo: los dos pasan al visor (ningún blip recibirá el toque)
      Object.keys(punteros).forEach(capturar);
      empezarPellizco();
    }
  });

  // En $mapa y no en el visor: el movimiento de un dedo que empezó en un blip llega desde el blip
  $mapa.on('pointermove', function (evento) {
    const original = evento.originalEvent;
    const id = String(original.pointerId);
    if (!punteros[id] || !gesto) {
      return;
    }
    $.extend(punteros[id], posicion(original));

    if (gesto.tipo === 'arrastre') {
      if (id !== gesto.id) {
        return;
      }
      const dx = punteros[id].x - gesto.inicioX;
      const dy = punteros[id].y - gesto.inicioY;
      if (!gesto.movido) {
        if (Math.abs(dx) + Math.abs(dy) < UMBRAL) {
          return; // todavía es un toque
        }
        gesto.movido = true;
        capturar(id);
        $mapa.addClass('mapa--arrastrando');
      }
      x = gesto.x + dx;
      y = gesto.y + dy;
    } else {
      const a = punteros[gesto.ids[0]];
      const b = punteros[gesto.ids[1]];
      const medioX = (a.x + b.x) / 2;
      const medioY = (a.y + b.y) / 2;
      // Dedos el doble de separados = el doble de zoom, sin pasar de los límites
      zoom = Math.min(ZOOM_MAXIMO, Math.max(zoomMinimo(), gesto.zoom * Math.hypot(b.x - a.x, b.y - a.y) / gesto.distancia));
      // El punto que estaba entre los dedos sigue entre los dedos
      x = medioX - gesto.mx * zoom;
      y = medioY - gesto.my * zoom;
    }
    dibujarPronto();
  });

  $mapa.on('pointerup pointercancel', function (evento) {
    const original = evento.originalEvent;
    const id = String(original.pointerId);
    if (!punteros[id]) {
      return;
    }
    const toque = gesto && gesto.tipo === 'arrastre' && !gesto.movido;
    const enBlip = punteros[id].enBlip;
    delete punteros[id];

    // Un toque (o un clic) sin arrastrar en el mapa cierra la tarjeta. En un
    // blip no: allí el evento click abre o cierra la suya.
    if (toque && !enBlip && evento.type === 'pointerup') {
      cerrarTarjeta(false);
    }
    const quedan = Object.keys(punteros);
    if (quedan.length === 1 && gesto && gesto.tipo === 'pellizco') {
      empezarArrastre(quedan[0], true); // el dedo que queda sigue moviendo el mapa
      aplicar(false); // y el zoom del pellizco se fija
    } else if (!quedan.length) {
      const eraPellizco = gesto && gesto.tipo === 'pellizco';
      gesto = null;
      $mapa.removeClass('mapa--arrastrando');
      if (eraPellizco) {
        aplicar(false);
      }
    }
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


  /* 9. MADRID ENTERO -----------------------------------------------------------
     El SVG de contacto.html solo tiene el barrio (1,5 × 2,4 km): se ve al
     instante y es el que hay sin JavaScript. El resto de Madrid (todo lo que
     queda dentro de la M-30, unos 7,6 × 10,9 km) está en data/mapa-madrid.json
     (unos 470 KB; ver tools/generar-mapa.js, apartado 10). Se pide con
     NoctuaDatos cuando el mapa está a menos de 600 px de verse y se pone en
     lugar del barrio sin que se note: lo que había en cada punto de la
     pantalla sigue ahí. Si no llega, se queda el barrio. */
  const NS = 'http://www.w3.org/2000/svg';
  const $grupoRotulos = $mapa.find('.mapa__rotulos');
  const TIPOS_DE_CALLE = ['peatonal', 'normal', 'media', 'grande', 'autovia'];

  /* Tipos de rótulo del mapa de Madrid: entre qué zooms se ven (los mismos
     que NIVELES_ROTULOS en el generador) y su clase en el CSS */
  const NIVELES_ROTULOS = {
    d: { desde: 0, hasta: ZOOM_CALLES, clase: 'rotulo rotulo--distrito' },
    b: { desde: ZOOM_CALLES, hasta: ZOOM_ROTULOS, clase: 'rotulo rotulo--barrio' },
    p: { desde: ZOOM_CALLES, hasta: Infinity, clase: 'rotulo rotulo--principal rotulo--parque' },
    a: { desde: 0.5, hasta: Infinity, clase: 'rotulo rotulo--principal' },
    c: { desde: ZOOM_ROTULOS, hasta: Infinity, clase: 'rotulo' },
    m: { desde: ZOOM_CALLES, hasta: Infinity, clase: 'marca-metro' },
    n: { desde: ZOOM_ROTULOS, hasta: Infinity, clase: 'rotulo rotulo--estacion' }
  };
  const SEPARACION_NOMBRE_ESTACION = 14; // px entre el centro de la «M» y el nombre

  function elementoSvg(etiqueta, atributos) {
    const elemento = document.createElementNS(NS, etiqueta);
    $.each(atributos, function (nombre, valor) {
      elemento.setAttribute(nombre, valor);
    });
    return elemento;
  }

  // Las estaciones lejanas son una «M» en un círculo, sin botón (como las del SVG sin JavaScript)
  function crearRotulo(r) {
    const elemento = elementoSvg(r.tipo === 'm' ? 'g' : 'text', { class: NIVELES_ROTULOS[r.tipo].clase });
    if (r.tipo === 'm') {
      elemento.appendChild(elementoSvg('circle', { r: 9 }));
      elemento.appendChild(elementoSvg('text', { dy: 3.5 })).textContent = 'M';
    } else {
      elemento.textContent = r.texto;
    }
    elemento.style.display = 'none';
    $grupoRotulos[0].appendChild(elemento);
    return elemento;
  }

  function rotulo(x0, y0, angulo, texto, tipo) {
    return {
      elemento: null,
      visible: false,
      x: x0,
      y: y0,
      angulo: angulo,
      texto: texto,
      tipo: tipo,
      desde: NIVELES_ROTULOS[tipo].desde,
      hasta: NIVELES_ROTULOS[tipo].hasta,
      separacion: tipo === 'n' ? SEPARACION_NOMBRE_ESTACION : 0
    };
  }

  function ponerMadrid(datos) {
    const dx = datos.desplazamiento[0];
    const dy = datos.desplazamiento[1];

    // El dibujo: un <path> por cuadro de 1 km y capa, en el orden del barrio
    const dibujo = document.createDocumentFragment();
    function capa(clase, trazados) {
      trazados.forEach(function (d) {
        dibujo.appendChild(elementoSvg('path', { class: clase, d: d }));
      });
    }
    // El fondo ya tiene el color de las manzanas: las calles, con su borde oscuro, las separan
    dibujo.appendChild(elementoSvg('rect', { class: 'mapa__fondo mapa__fondo--ciudad', width: datos.ancho, height: datos.alto }));
    capa('mapa__parques', datos.capas.parques);
    capa('mapa__sendas', datos.capas.sendas);
    capa('mapa__agua', datos.capas.agua);
    TIPOS_DE_CALLE.forEach(function (tipo) {
      capa('mapa__borde mapa__borde--' + tipo, datos.capas[tipo]);
    });
    TIPOS_DE_CALLE.forEach(function (tipo) {
      capa('mapa__calle mapa__calle--' + tipo, datos.capas[tipo]);
    });
    // Las rutas a pie son las del barrio, corridas hasta su sitio en Madrid
    const $rutas = $mundo.find('.mapa__rutas').attr('transform', 'translate(' + dx + ' ' + dy + ')').detach();
    $mundo.empty().append(dibujo, $rutas);

    // Todo lo que está en metros pasa a medirse desde la esquina de Madrid
    ANCHO = datos.ancho;
    ALTO = datos.alto;
    $svg.attr({ 'data-ancho': ANCHO, 'data-alto': ALTO });
    [noctua].concat(metros, blips).forEach(function (punto) {
      punto.x += dx;
      punto.y += dy;
    });
    // La vista no se mueve (tampoco si se está arrastrando o pellizcando)
    x -= dx * zoom;
    y -= dy * zoom;
    if (gesto && gesto.tipo === 'arrastre') {
      gesto.x -= dx * zoom;
      gesto.y -= dy * zoom;
    } else if (gesto) {
      gesto.mx += dx;
      gesto.my += dy;
    }

    // Rótulos: fuera los del barrio y dentro los de Madrid
    $grupoRotulos.empty();
    rotulos = datos.rotulos.map(function (r) {
      return rotulo(r[0], r[1], r[2], r[3], r[4]);
    });
    datos.metro.forEach(function (estacion) {
      rotulos.push(rotulo(estacion[0], estacion[1], 0, 'M', 'm'));
      if (estacion[2]) {
        rotulos.push(rotulo(estacion[0], estacion[1], 0, estacion[2], 'n'));
      }
    });

    // Lo que leen los lectores de pantalla
    $svg.find('#mapa-titulo').text('Mapa de Madrid con Noctua Automóviles y el metro');
    const $descripcion = $svg.find('#mapa-descripcion');
    $descripcion.text(datos.descripcion + ' ' + $descripcion.text().replace(/^[^.]*\.\s*/, ''));
    $visor.attr('aria-label', 'Mapa de Madrid');

    $mapa.addClass('mapa--madrid');
    aplicar(false);
    precalentar();
  }

  /* Mientras se arrastra, el dibujo se pinta sin suavizar los bordes (ver el
     CSS). La primera vez que el navegador pinta así tiene que preparar la
     tarjeta gráfica, y el primer arrastre daba un tirón de unos 300 ms.
     Por eso se hace antes, en cuanto el mapa está en la pantalla: un solo
     fotograma pintado así, que no se nota. */
  function precalentar() {
    if (!('IntersectionObserver' in window)) {
      return;
    }
    const vigia = new IntersectionObserver(function (entradas) {
      if (!entradas[0].isIntersecting) {
        return;
      }
      vigia.disconnect();
      $mapa.addClass('mapa--precalentar');
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          $mapa.removeClass('mapa--precalentar');
        });
      });
    });
    vigia.observe($mapa[0]);
  }

  function cargarMadrid() {
    NoctuaDatos.mapaMadrid().done(ponerMadrid);
  }
  if ('IntersectionObserver' in window) {
    const vigia = new IntersectionObserver(function (entradas) {
      if (entradas[0].isIntersecting) {
        vigia.disconnect();
        cargarMadrid();
      }
    }, { rootMargin: '600px 0px' });
    vigia.observe($mapa[0]);
  } else {
    cargarMadrid();
  }
});
