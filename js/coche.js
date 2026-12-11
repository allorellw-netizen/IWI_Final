/* ==========================================================================
   Noctua Automóviles · Ficha de coche (coche.html?id=…) con jQuery
   1. Lee el id de la URL y busca el coche en data/coches.json
      (si no existe, lleva a 404.html)
   2. Rellena la página: títulos, precio, datos, historia y ficha técnica
   3. Galería de fotos con miniaturas, flechas y teclado
   4. Selector de color, sincronizado con la galería
   5. Contadores que suben desde 0 al entrar en la pantalla
   6. Formulario de alquiler por días (validación en js/formularios.js)
   7. Otros coches parecidos (carrusel en móvil y tablet)
   8. Solo en móvil y tablet: ficha técnica y equipamiento plegados, y la
      barra fija de abajo con el botón "Alquilar"
   ========================================================================== */

$(function () {
  'use strict';

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const ENTREGAS = {
    concesionario: 'Lo tendremos preparado en nuestra sala de la calle de Jorge Juan, 47.',
    domicilio: 'Te lo llevaremos a casa sin coste.'
  };
  const MAXIMO_DIAS = 30; // duración máxima de un alquiler

  /* Las funciones de fechas locales están en js/datos.js, porque también las
     usa el formulario del taller (Servicios). Aquí les damos un nombre corto.
     Van arriba, antes de cargar los datos: si los coches ya estaban cargados
     (p. ej. los pidió antes js/favoritos.js), .done() se ejecuta en el acto,
     y una constante declarada más abajo aún no existiría. */
  const fechaIso = NoctuaDatos.fechaIso;   // Date → "2026-12-10" (hora local, no UTC)
  const aFecha = NoctuaDatos.aFecha;       // "2026-12-10" → Date
  const sumarDias = NoctuaDatos.sumarDias; // "2026-12-10" + 3 → "2026-12-13"

  // Los 6 datos de la ficha técnica que se ven en el móvil sin desplegarla
  const DATOS_PRINCIPALES = ['Motor', 'Potencia', 'Par máximo', 'De 0 a 100 km/h', 'Velocidad máxima', 'Cambio'];
  const EQUIPAMIENTO_VISIBLE = 3; // elementos del equipamiento que se ven sin desplegar

  // El mismo corte que el CSS: por debajo de 992 px, móvil y tablet
  const pantallaPequena = window.matchMedia('(max-width: 991.98px)');

  // URLSearchParams lee la parte "?id=porsche-911-gt3" de la dirección
  const idCoche = new URLSearchParams(window.location.search).get('id');

  // Sin id no hay nada que mostrar: directamente a la página de error
  if (!idCoche) {
    irA404();
    return;
  }

  /* location.replace (y no location.href) sustituye esta dirección en el
     historial: al pulsar "Atrás" en la 404 no se vuelve a la ficha rota. */
  function irA404() {
    window.location.replace(NoctuaDatos.base + '404.html');
  }


  /* 1. CARGAR LOS DATOS ------------------------------------------------------ */
  NoctuaDatos.coches()
    .done(function (coches) {
      // $.grep filtra el array; nos quedamos con el primero (el id es único)
      const coche = $.grep(coches, function (c) { return c.id === idCoche; })[0];
      if (!coche) {
        irA404();
        return;
      }
      rellenarPagina(coche);
      prepararGaleria(coche);
      prepararContadores(coche);
      prepararReserva(coche);
      mostrarRelacionados(coche, coches);
      prepararPlegados();
      prepararBarra(coche);
      // Los bloques creados con los datos también aparecen al hacer scroll
      NoctuaAnimaciones.observar($('#relato, #relacionados').find('[data-animar]'));
    })
    .fail(function () {
      $('#titulo-coche').text('No hemos podido cargar este coche');
      $('#coche-lema').text('Inténtalo de nuevo en unos minutos o vuelve al catálogo.');
    });


  /* 2. RELLENAR LA PÁGINA ---------------------------------------------------- */
  function rellenarPagina(coche) {
    const nombre = coche.marca + ' ' + coche.modelo;
    const formatear = NoctuaDatos.formatearNumero;

    // Título de la pestaña y descripción para buscadores, propios de cada coche
    document.title = nombre + ' | Noctua Automóviles';
    $('meta[name="description"]').attr('content', nombre + ': ' + coche.resumen);

    $('#miga-coche').text(nombre);
    $('#coche-antetitulo').text(coche.marca + ' · ' + coche.estado + ' · ' + coche.tipo);
    // La marca en un span aparte, más pequeña; el lector de pantalla lee "Porsche 911 GT3"
    const $titulo = $('#titulo-coche').empty()
      .append($('<span>', { class: 'ficha__marca' }).text(coche.marca))
      .append(' ');
    NoctuaDatos.escribirSinCortes($titulo, coche.modelo); // "GT-R" no se parte en dos líneas
    $('#coche-lema').text(coche.lema);
    $('#coche-precio').text(NoctuaDatos.formatearPrecio(coche.precio));
    $('#coche-alquiler').text(NoctuaDatos.formatearPrecio(coche.alquilerDia));
    $('#coche-resumen').text(coche.resumen);
    $('#enlace-comparar').attr('href', 'comparador.html?coches=' + encodeURIComponent(coche.id))
      // El corazón de favoritos, al lado (js/favoritos.js; si no hay localStorage no se añade nada)
      .after(NoctuaFavoritos.crearBoton(coche, 'boton-favorito--ficha'));

    // "Financiación: desde 3879 €/mes", con la entrada y el plazo por defecto de la calculadora
    const condiciones = NoctuaDatos.FINANCIACION;
    $('#coche-cuota').text(NoctuaDatos.formatearPrecio(NoctuaDatos.calcularCuota(coche.precio, condiciones.entrada, condiciones.plazo).cuota));
    // El enlace abre la calculadora con este coche ya elegido
    $('#enlace-financiacion').attr('href', 'servicios.html?coche=' + encodeURIComponent(coche.id) + '#financiacion');

    // Datos rápidos bajo los botones
    rellenarLista($('#datos-rapidos'), [
      ['Año', coche.anio],
      //  : espacio que no se parte entre la cifra y la unidad
      ['Kilómetros', formatear(coche.kilometros) + ' km'],
      ['Combustible', coche.combustible],
      ['Tracción', coche.traccion]
    ]);

    // Ficha técnica completa
    rellenarLista($('#ficha-tecnica'), [
      ['Marca', coche.marca],
      ['Modelo', coche.modelo],
      ['Tipo', coche.tipo],
      ['Estado', coche.estado + (coche.kilometros ? ', ' + formatear(coche.kilometros) + ' km' : '')],
      ['Año', coche.anio],
      ['Motor', coche.motor],
      ['Combustible', coche.combustible],
      ['Potencia', formatear(coche.potencia) + ' CV'],
      ['Par máximo', formatear(coche.par) + ' Nm'],
      ['De 0 a 100 km/h', formatear(coche.aceleracion.toFixed(1)) + ' s'],
      ['Velocidad máxima', formatear(coche.velocidadMaxima) + ' km/h'],
      ['Cambio', coche.cambio],
      ['Tracción', coche.traccion],
      ['Peso', formatear(coche.peso) + ' kg'],
      ['Plazas', coche.plazas]
    ]);

    /* En el móvil solo se ven los datos principales: el resto lleva la clase
       tabla-datos__extra y se despliega con el botón (ver prepararPlegados) */
    $('#ficha-tecnica > div').each(function () {
      if ($.inArray($(this).children('dt').text(), DATOS_PRINCIPALES) === -1) {
        $(this).addClass('tabla-datos__extra');
      }
    });

    $.each(coche.equipamiento, function (i, elemento) {
      const $elemento = $('<li>').text(elemento).appendTo('#equipamiento');
      if (i >= EQUIPAMIENTO_VISIBLE) {
        $elemento.addClass('equipamiento__extra');
      }
    });

    /* Historia: un bloque por capítulo, con una foto del coche. Si hay más
       capítulos que fotos, se vuelve a empezar (operador %, resto de la división).
       Empezamos por la segunda foto: la primera ya está en la galería. */
    $.each(coche.historia, function (i, capitulo) {
      const foto = coche.fotos[(i + 1) % coche.fotos.length];
      $('<article>', { class: 'relato__bloque' })
        .append($('<div>', { class: 'relato__foto', 'data-animar': '' })
          .append(NoctuaDatos.crearImagen(foto, '(min-width: 992px) 55vw, 100vw')))
        .append($('<div>', { class: 'relato__texto', 'data-animar': '' })
          .append($('<span>', { class: 'relato__numero cifra', 'aria-hidden': 'true' }).text('0' + (i + 1)))
          .append($('<h3>').text(capitulo.titulo))
          .append($('<p>').text(capitulo.texto)))
        .appendTo('#relato');
    });
  }

  // Crea los pares <div><dt>…</dt><dd>…</dd></div> de una lista de definiciones
  function rellenarLista($lista, filas) {
    $.each(filas, function (i, fila) {
      $('<div>')
        .append($('<dt>').text(fila[0]))
        .append($('<dd>').text(fila[1]))
        .appendTo($lista);
    });
  }


  /* 3 y 4. GALERÍA Y SELECTOR DE COLOR -----------------------------------------
     Las dos partes muestran la misma foto grande:
     - al pulsar una miniatura o una flecha, se marca el color de esa foto;
     - al elegir un color, se muestra la primera foto de ese color. */
  function prepararGaleria(coche) {
    const fotos = coche.fotos;
    const tamanoGrande = '(min-width: 992px) 58vw, 100vw';
    let actual = 0;

    // Foto grande: es lo primero que se ve, así que se carga ya y con prioridad alta
    const $principal = NoctuaDatos.crearImagen(fotos[0], tamanoGrande)
      .attr({ id: 'foto-principal', loading: 'eager', fetchpriority: 'high' })
      .prependTo('#galeria-marco');

    // Una miniatura por foto
    $.each(fotos, function (i, foto) {
      $('<button>', { class: 'galeria__miniatura', type: 'button', 'aria-label': 'Ver la foto ' + (i + 1) + ' de ' + fotos.length })
        .append(NoctuaDatos.crearImagen(foto, '150px').attr('alt', ''))
        .on('click', function () { mostrarFoto(i); })
        .appendTo('#miniaturas');
    });

    // Con una sola foto, las flechas y las miniaturas sobran
    if (fotos.length < 2) {
      $('.galeria__flecha, #miniaturas, #contador-fotos').remove();
    }

    // Muestras de color: botones de opción (radio) con el color de fondo de su foto
    const colores = $.grep(fotos, function (foto) { return foto.color; });
    if (!colores.length) {
      $('#selector-color').remove();
    }
    $.each(colores, function (i, foto) {
      $('<label>', { class: 'muestra', title: foto.color })
        .append($('<input>', { type: 'radio', name: 'color', value: foto.color }))
        .append($('<span>', { class: 'muestra__circulo' }).css('background-color', foto.hex))
        .append($('<span>', { class: 'visually-hidden' }).text(foto.color))
        .appendTo('#muestras');
    });

    $('#muestras').on('change', 'input', function () {
      const color = this.value;
      // La primera foto con ese color
      $.each(fotos, function (i, foto) {
        if (foto.color === color) {
          mostrarFoto(i);
          return false; // en $.each, return false corta el bucle
        }
      });
    });

    function marcarColor(foto) {
      // Las fotos sin color (p. ej. una vista trasera) dejan marcado el color anterior
      if (!foto.color) {
        return;
      }
      $('#muestras input').filter(function () { return this.value === foto.color; }).prop('checked', true);
      $('#nombre-color').text(foto.color);
    }

    /* Cambia la foto grande con un fundido: baja la opacidad, cambia la foto
       y la vuelve a subir cuando ha cargado ('load'). Si ya estaba en la caché
       (complete), sube enseguida. */
    function mostrarFoto(indice, primeraVez) {
      if (indice === actual && !primeraVez) {
        return;
      }
      actual = indice;
      const foto = fotos[indice];

      $('#miniaturas .galeria__miniatura')
        .removeAttr('aria-current')
        .eq(indice).attr('aria-current', 'true');
      $('#contador-fotos').text((indice + 1) + ' / ' + fotos.length);
      marcarColor(foto);

      const $credito = $('#credito-foto').empty().append('Foto: ');
      $('<a>', { href: foto.enlace, target: '_blank', rel: 'noopener' }).text(foto.autor).appendTo($credito);
      $credito.append(' en Unsplash');

      if (primeraVez) {
        return;
      }
      $principal.stop(true).fadeTo(150, 0, function () {
        const mostrar = function () { $principal.stop(true).fadeTo(250, 1); };
        $principal.one('load error', mostrar).attr({
          src: NoctuaDatos.base + foto.archivo + '-800.webp',
          srcset: NoctuaDatos.base + foto.archivo + '-800.webp 800w, ' + NoctuaDatos.base + foto.archivo + '-1600.webp 1600w',
          alt: foto.alt
        });
        if ($principal[0].complete) {
          $principal.off('load error', mostrar);
          mostrar();
        }
      });
    }

    // Flechas: el operador % hace que después de la última se vuelva a la primera
    $('#foto-anterior').on('click', function () {
      mostrarFoto((actual - 1 + fotos.length) % fotos.length);
    });
    $('#foto-siguiente').on('click', function () {
      mostrarFoto((actual + 1) % fotos.length);
    });

    // Teclado: con el foco dentro de la galería, las flechas izquierda y derecha cambian de foto
    $('#galeria').on('keydown', function (evento) {
      if (evento.key === 'ArrowLeft') {
        $('#foto-anterior').trigger('click');
        evento.preventDefault();
      } else if (evento.key === 'ArrowRight') {
        $('#foto-siguiente').trigger('click');
        evento.preventDefault();
      }
    });

    // Estado inicial: primera foto y, si la primera no tiene color, el primer color de la lista
    mostrarFoto(0, true);
    if (!fotos[0].color && colores.length) {
      marcarColor(colores[0]);
    }
  }


  /* 5. CONTADORES ANIMADOS ----------------------------------------------------
     Cuando la sección "En cifras" entra en la pantalla, cada número sube
     desde 0 hasta su valor con .animate() de jQuery. .animate() no solo
     anima estilos: aquí anima la propiedad "valor" de un objeto normal y,
     en cada paso (step), escribimos el número redondeado en la página. */
  function prepararContadores(coche) {
    // Cada número dice en data-campo qué dato del coche muestra: lo copiamos a
    // data-valor, que es donde lo lee el contador común (NoctuaAnimaciones.contar, en js/main.js)
    $('#cifras .cifras__numero').each(function () {
      $(this).data('valor', coche[$(this).data('campo')]);
    });
    NoctuaAnimaciones.contar('#cifras');
  }


  /* 6. ALQUILER POR DÍAS ----------------------------------------------------- */

  /* Días de alquiler entre la recogida y la devolución (del 10 al 13 = 3 días).
     Se redondea porque, con el cambio de hora, un día puede durar 23 o 25 horas. */
  function diasEntre(recogida, devolucion) {
    return Math.round((aFecha(devolucion) - aFecha(recogida)) / 86400000);
  }

  // Comprueba que una fecha ISO está completa y es real (un navegador sin calendario deja escribirla a mano)
  function esFechaValida(iso) {
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !isNaN(aFecha(iso).getTime());
  }

  function prepararReserva(coche) {
    const $formulario = $('#formulario-reserva');
    const $recogida = $('#reserva-recogida');
    const $devolucion = $('#reserva-devolucion');
    const $total = $('#reserva-total');
    $('#reserva-coche').val(coche.marca + ' ' + coche.modelo);

    // Se puede recoger desde mañana hasta dentro de 90 días
    const manana = sumarDias(fechaIso(new Date()), 1);
    $recogida.attr({ min: manana, max: sumarDias(manana, 89) });
    // Hasta que se elija la recogida, la devolución va de pasado mañana en adelante
    $devolucion.attr({ min: sumarDias(manana, 1), max: sumarDias(manana, 89 + MAXIMO_DIAS) });

    /* Al cambiar la recogida, el calendario de la devolución se ajusta:
       como pronto, el día siguiente y, como tarde, 30 días después.
       Así js/formularios.js, que comprueba los atributos min y max de las
       fechas, ya sabe qué devoluciones son válidas: no hace falta otra regla. */
    function ajustarDevolucion() {
      const recogida = $recogida.val();
      if (esFechaValida(recogida)) {
        $devolucion.attr({ min: sumarDias(recogida, 1), max: sumarDias(recogida, MAXIMO_DIAS) });
      }
    }

    /* Precio total en vivo: días × precio por día. Solo se muestra cuando las
       dos fechas son válidas y la devolución es posterior a la recogida. */
    function actualizarTotal() {
      const recogida = $recogida.val();
      const devolucion = $devolucion.val();
      const dias = esFechaValida(recogida) && esFechaValida(devolucion) ? diasEntre(recogida, devolucion) : 0;

      if (dias >= 1 && dias <= MAXIMO_DIAS) {
        $total.empty()
          .append('Total: ')
          .append($('<strong>', { class: 'cifra' }).text(NoctuaDatos.formatearPrecio(dias * coche.alquilerDia)))
          .append(' (' + (dias === 1 ? '1 día' : dias + ' días') + ' a ' + NoctuaDatos.formatearPrecio(coche.alquilerDia) + ' al día)');
      } else {
        $total.text('Elige las fechas para ver el precio total.');
      }
    }

    const opciones = {
      alEnviar: function (datos) {
        mostrarConfirmacion(datos, coche);
      }
    };
    NoctuaFormularios.preparar($formulario, opciones);

    // 'input change': 'input' para los navegadores que actualizan mientras se escribe la fecha
    $recogida.on('input change', function () {
      ajustarDevolucion();
      // Si la devolución ya tenía fecha y se había comprobado, se vuelve a comprobar con los nuevos límites
      if ($devolucion.val() && ($formulario.data('intentado') || $devolucion.hasClass('campo--error'))) {
        NoctuaFormularios.validar($devolucion, opciones);
      }
      actualizarTotal();
    });
    $devolucion.on('input change', actualizarTotal);
  }

  /* El formulario no se envía a ningún servidor (es un proyecto académico):
     mostramos en su lugar un resumen de la solicitud. */
  function mostrarConfirmacion(datos, coche) {
    const nombrePila = datos.nombre.split(' ')[0];
    const dias = diasEntre(datos.recogida, datos.devolucion);
    // "jueves 10 de diciembre de 2026"
    const dia = function (iso) { return DIAS[aFecha(iso).getDay()] + ' ' + NoctuaDatos.formatearFecha(iso); };

    const $confirmacion = $('<div>', { class: 'reserva__confirmacion', tabindex: '-1', role: 'status' })
      .append($('<span>', { class: 'reserva__icono', 'aria-hidden': 'true' }).text('✓'))
      .append($('<h3>').text('¡Gracias, ' + nombrePila + '!'))
      .append($('<p>').text('Hemos recibido tu solicitud para alquilar el ' + datos.coche + ' del ' + dia(datos.recogida) +
        ' al ' + dia(datos.devolucion) + ' (' + (dias === 1 ? '1 día' : dias + ' días') + ', ' +
        NoctuaDatos.formatearPrecio(dias * coche.alquilerDia) + ' en total). ' + ENTREGAS[datos.entrega] +
        ' Te llamaremos al ' + datos.telefono + ' para confirmar la reserva.'))
      .append($('<p>', { class: 'texto-secundario' }).text('Proyecto académico: estos datos no se envían ni se guardan en ningún sitio.'));

    $('#caja-reserva').empty().append($confirmacion);
    // Llevamos el foco al mensaje para que el lector de pantalla lo lea y el usuario lo vea
    $confirmacion.trigger('focus');
  }


  /* 7. OTROS COCHES -----------------------------------------------------------
     Los tres más parecidos: primero los del mismo tipo y después los de
     precio más cercano (NoctuaDatos.cochesParecidos, en js/datos.js). */
  function mostrarRelacionados(coche, coches) {
    $.each(NoctuaDatos.cochesParecidos(coche, coches).slice(0, 3), function (i, otro) {
      $('<div>', { class: 'col-12 col-md-6 col-lg-4', 'data-animar': '' })
        .append(NoctuaDatos.crearTarjetaCoche(otro))
        .appendTo('#relacionados');
    });
    $('#relacionados').attr('aria-busy', 'false');
    // En móvil y tablet, fila deslizable (las tarjetas ya existen: ya se pueden medir)
    NoctuaCarrusel.preparar('#relacionados');
  }


  /* 8a. FICHA TÉCNICA Y EQUIPAMIENTO PLEGADOS (móvil y tablet) ------------------
     Los datos que no son principales se ocultan con .hide() de jQuery, y no
     con el CSS, por un motivo: al desplegarlos, slideDown les devuelve su
     display de antes (grid en la ficha técnica, flex en el equipamiento). Si
     estuvieran ocultos por el CSS, jQuery los mostraría como display: block
     y el dato y su valor ya no irían en la misma fila.
     En escritorio, el CSS los muestra siempre (display ... !important). */
  function prepararPlegados() {
    const plegables = [
      ['#ver-ficha-completa', $('#ficha-tecnica .tabla-datos__extra')],
      ['#ver-equipamiento', $('#equipamiento .equipamiento__extra')]
    ];
    $.each(plegables, function (i, par) {
      if (par[1].length) {
        NoctuaPlegable.preparar(par[0], par[1]);
      } else {
        $(par[0]).remove(); // no hay nada más que enseñar
      }
    });

    // En móvil y tablet, empiezan cerrados; también si se gira la tableta y vuelve a ser estrecha
    function cerrarEnPantallaPequena() {
      if (pantallaPequena.matches) {
        $.each(plegables, function (i, par) {
          NoctuaPlegable.cerrar(par[0]);
        });
      }
    }
    cerrarEnPantallaPequena();
    pantallaPequena.addEventListener('change', cerrarEnPantallaPequena);
  }


  /* 8b. BARRA FIJA DE ALQUILER (móvil y tablet) ----------------------------------
     Aparece cuando el usuario ya ha pasado los botones de arriba ("Alquilar
     este coche"), para que siempre tenga a mano el precio y el botón. Se
     esconde mientras se ven el formulario (ya no hace falta y no debe tapar
     ningún campo ni el botón de enviar) o el pie (para no taparlo).
     - Formulario y pie: IntersectionObserver avisa cuando entran o salen de
       la pantalla, que es lo único que importa de ellos.
     - Botones de arriba: aquí importa además el sentido (si han quedado por
       ARRIBA o siguen por debajo). Si la página salta de golpe por encima de
       ellos (al volver atrás, el navegador recupera la posición; o un enlace
       a un ancla), nunca llegan a "entrar" en la pantalla y el observador no
       avisaría. Por eso su posición se mira en cada scroll, como mucho una
       vez por fotograma (requestAnimationFrame). */
  function prepararBarra(coche) {
    const $barra = $('#barra-reserva');
    $('#barra-nombre').text(coche.modelo);
    $('#barra-precio').text(NoctuaDatos.formatearPrecio(coche.alquilerDia));

    if (!('IntersectionObserver' in window)) {
      return; // navegador muy antiguo: sin barra, la página funciona igual
    }

    const estado = { formulario: false, pie: false };
    const acciones = $('.ficha__acciones')[0];
    const zonas = {
      formulario: $('#reserva')[0],
      pie: $('footer.pie')[0]
    };

    function actualizar() {
      // Los botones de arriba han quedado por encima del borde superior
      const pasados = acciones.getBoundingClientRect().bottom < 0;
      const visible = pasados && !estado.formulario && !estado.pie;
      $barra.toggleClass('barra-reserva--visible', visible);
      // El botón "Volver arriba" (js/main.js) sube para no quedar encima de la barra
      $('body').toggleClass('con-barra-reserva', visible);
    }

    const observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.target === zonas.formulario) {
          estado.formulario = entrada.isIntersecting;
        } else {
          estado.pie = entrada.isIntersecting;
        }
      });
      actualizar();
    });
    $.each(zonas, function (nombre, zona) {
      observador.observe(zona);
    });

    let pendiente = false;
    $(window).on('scroll resize', function () {
      if (!pendiente) {
        pendiente = true;
        window.requestAnimationFrame(function () {
          pendiente = false;
          actualizar();
        });
      }
    });
    actualizar();
  }
});
