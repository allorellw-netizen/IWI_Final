/* ==========================================================================
   Noctua Automóviles · Ficha de coche (coche.html?id=…) con jQuery
   1. Lee el id de la URL y busca el coche en data/coches.json
      (si no existe, lleva a 404.html)
   2. Rellena la página: títulos, precio, datos, historia y ficha técnica
   3. Galería de fotos con miniaturas, flechas y teclado
   4. Selector de color, sincronizado con la galería
   5. Contadores que suben desde 0 al entrar en la pantalla
   6. Formulario de reserva de prueba (validación en js/formularios.js)
   7. Otros coches parecidos
   ========================================================================== */

$(function () {
  'use strict';

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const FRANJAS = { manana: 'por la mañana', tarde: 'por la tarde' };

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
    $('#titulo-coche').empty()
      .append($('<span>', { class: 'ficha__marca' }).text(coche.marca))
      .append(' ')
      .append(document.createTextNode(coche.modelo));
    $('#coche-lema').text(coche.lema);
    $('#coche-precio').text(NoctuaDatos.formatearPrecio(coche.precio));
    $('#coche-resumen').text(coche.resumen);
    $('#enlace-comparar').attr('href', 'comparador.html?coches=' + encodeURIComponent(coche.id));

    // Datos rápidos bajo los botones
    rellenarLista($('#datos-rapidos'), [
      ['Año', coche.anio],
      ['Kilómetros', formatear(coche.kilometros) + ' km'],
      ['Combustible', coche.combustible],
      ['Tracción', coche.traccion]
    ]);

    // Ficha técnica completa
    rellenarLista($('#ficha-tecnica'), [
      ['Marca', coche.marca],
      ['Modelo', coche.modelo],
      ['Tipo', coche.tipo],
      ['Estado', coche.estado + (coche.kilometros ? ', ' + formatear(coche.kilometros) + ' km' : '')],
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

    $.each(coche.equipamiento, function (i, elemento) {
      $('<li>').text(elemento).appendTo('#equipamiento');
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
    const $numeros = $('#cifras .cifras__numero');

    function formatear(valor, decimales) {
      return NoctuaDatos.formatearNumero(decimales ? valor.toFixed(decimales) : Math.round(valor));
    }

    function contar() {
      $numeros.each(function () {
        const $numero = $(this);
        const final = coche[$numero.data('campo')];
        const decimales = $numero.data('decimales') || 0;
        $({ valor: 0 }).animate({ valor: final }, {
          duration: 1800,
          easing: 'swing',
          step: function (ahora) { $numero.text(formatear(ahora, decimales)); },
          complete: function () { $numero.text(formatear(final, decimales)); }
        });
      });
    }

    // Sin IntersectionObserver (navegadores muy antiguos), contamos directamente
    if (!('IntersectionObserver' in window)) {
      contar();
      return;
    }
    const observador = new IntersectionObserver(function (entradas) {
      if (entradas[0].isIntersecting) {
        observador.disconnect(); // solo una vez
        contar();
      }
    }, { threshold: 0.4 });
    observador.observe($('#cifras')[0]);
  }


  /* 6. RESERVA DE PRUEBA ------------------------------------------------------ */

  // Fecha local en formato ISO ("2026-12-10"). toISOString() no sirve: usa la hora UTC
  // y, cerca de medianoche, daría el día anterior o el siguiente.
  function fechaIso(fecha) {
    const dosCifras = function (n) { return (n < 10 ? '0' : '') + n; };
    return fecha.getFullYear() + '-' + dosCifras(fecha.getMonth() + 1) + '-' + dosCifras(fecha.getDate());
  }

  function diaDeLaSemana(iso) {
    const partes = iso.split('-').map(Number);
    return new Date(partes[0], partes[1] - 1, partes[2]).getDay(); // 0 = domingo, 6 = sábado
  }

  function prepararReserva(coche) {
    const $formulario = $('#formulario-reserva');
    const $fecha = $('#reserva-fecha');
    const $franja = $('#reserva-franja');
    $('#reserva-coche').val(coche.marca + ' ' + coche.modelo);

    // Se puede reservar desde mañana hasta dentro de 60 días
    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const limite = new Date();
    limite.setDate(limite.getDate() + 60);
    $fecha.attr({ min: fechaIso(manana), max: fechaIso(limite) });

    /* Regla propia de este formulario: los sábados solo abrimos por la mañana.
       js/formularios.js la llama después de sus comprobaciones generales. */
    const opciones = {
      validarExtra: function ($campo) {
        if ($campo.is($franja) && $franja.val() === 'tarde' && $fecha.val() && diaDeLaSemana($fecha.val()) === 6) {
          return 'Los sábados solo abrimos por la mañana (10:00 a 14:00).';
        }
        return '';
      },
      alEnviar: function (datos) {
        mostrarConfirmacion(datos);
      }
    };
    NoctuaFormularios.preparar($formulario, opciones);

    // Si cambia la fecha y la franja ya se había comprobado, se vuelve a comprobar
    $fecha.on('change', function () {
      if ($franja.val() && $formulario.data('intentado')) {
        NoctuaFormularios.validar($franja, opciones);
      }
    });
  }

  /* El formulario no se envía a ningún servidor (es un proyecto académico):
     mostramos en su lugar un resumen de la solicitud. */
  function mostrarConfirmacion(datos) {
    const nombrePila = datos.nombre.split(' ')[0];
    const dia = DIAS[diaDeLaSemana(datos.fecha)] + ' ' + NoctuaDatos.formatearFecha(datos.fecha);

    const $confirmacion = $('<div>', { class: 'reserva__confirmacion', tabindex: '-1', role: 'status' })
      .append($('<span>', { class: 'reserva__icono', 'aria-hidden': 'true' }).text('✓'))
      .append($('<h3>').text('¡Gracias, ' + nombrePila + '!'))
      .append($('<p>').text('Hemos recibido tu solicitud para probar el ' + datos.coche + ' el ' + dia + ', ' +
        FRANJAS[datos.franja] + '. Te llamaremos al ' + datos.telefono + ' para confirmar la cita.'))
      .append($('<p>', { class: 'texto-secundario' }).text('Proyecto académico: estos datos no se envían ni se guardan en ningún sitio.'));

    $('#caja-reserva').empty().append($confirmacion);
    // Llevamos el foco al mensaje para que el lector de pantalla lo lea y el usuario lo vea
    $confirmacion.trigger('focus');
  }


  /* 7. OTROS COCHES -----------------------------------------------------------
     Primero los del mismo tipo; después, los de precio más parecido. */
  function mostrarRelacionados(coche, coches) {
    const otros = $.grep(coches, function (c) { return c.id !== coche.id; });
    otros.sort(function (a, b) {
      const mismoTipo = (b.tipo === coche.tipo) - (a.tipo === coche.tipo);
      return mismoTipo || Math.abs(a.precio - coche.precio) - Math.abs(b.precio - coche.precio);
    });

    $.each(otros.slice(0, 3), function (i, otro) {
      $('<div>', { class: 'col-12 col-md-6 col-lg-4', 'data-animar': '' })
        .append(NoctuaDatos.crearTarjetaCoche(otro))
        .appendTo('#relacionados');
    });
    $('#relacionados').attr('aria-busy', 'false');
  }
});
