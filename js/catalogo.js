/* ==========================================================================
   Noctua Automóviles · Catálogo (jQuery)
   - Crea una tarjeta por coche a partir de data/coches.json
   - Filtros por marca, tipo, estado, precio y potencia, y búsqueda por texto
   - Ordenación (destacados, precio, potencia, año)
   - Los filtros se guardan en la dirección (catalogo.html?marca=Porsche):
     se puede recargar o compartir el enlace y el catálogo sale igual filtrado
   - En móvil y tablet: buscador fuera del panel, tarjeta compacta y
     botón "Ver más" (los coches aparecen de 6 en 6)
   - Filtro "Solo favoritos" (catalogo.html?favoritos=1), con los coches
     guardados con el corazón (NoctuaFavoritos, en js/favoritos.js)
   Los datos los carga NoctuaDatos (js/datos.js) y las animaciones al hacer
   scroll las gestiona NoctuaAnimaciones (js/main.js).
   ========================================================================== */

$(function () {
  'use strict';

  // Elementos que usamos varias veces
  const $formulario = $('#formulario-filtros');
  const $buscar = $('#buscar');
  // Los dos buscadores: el del panel (escritorio) y el de encima de los resultados (móvil y tablet)
  const $buscadores = $('#buscar, #buscar-movil');
  const $precio = $('#precio-maximo');
  const $potencia = $('#potencia-minima');
  const $orden = $('#orden');
  const $resultados = $('#resultados');
  const $contador = $('#contador');
  const $sinResultados = $('#sin-resultados');
  const $sinFavoritos = $('#sin-favoritos');
  const $soloFavoritos = $formulario.find('[name="favoritos"]');

  let coches = [];          // los datos del JSON
  let visibles = [];        // los coches que cumplen los filtros, ya ordenados
  const columnas = {};      // la columna de la rejilla de cada coche, por su id
  const limites = {};       // mínimos y máximos de los deslizadores

  /* "Ver más" (móvil y tablet): se enseñan los coches de 6 en 6.
     matchMedia pregunta al navegador si se cumple un media query, igual que
     el CSS: así el corte (992 px) es el mismo en los dos sitios. */
  const POR_TANDA = 6;
  let limite = POR_TANDA;   // cuántos coches se enseñan ahora
  const pantallaPequena = window.matchMedia('(max-width: 991.98px)');


  /* 1. UTILIDADES ----------------------------------------------------------- */

  /* Quita las tildes y pasa a minúsculas, para que buscar "rs6" o "aventador"
     encuentre lo mismo que "RS 6" o "Aventador". normalize('NFD') separa
     cada letra de su tilde y la expresión regular borra las tildes. */
  function normalizar(texto) {
    return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Valores distintos de un campo, ordenados alfabéticamente (p. ej. todas las marcas)
  function valoresUnicos(campo) {
    const valores = [];
    $.each(coches, function (i, coche) {
      if ($.inArray(coche[campo], valores) === -1) {
        valores.push(coche[campo]);
      }
    });
    return valores.sort(function (a, b) {
      return a.localeCompare(b, 'es');
    });
  }

  function textoCoches(numero) {
    return numero === 1 ? '1 coche' : numero + ' coches';
  }


  /* 2. PREPARAR LOS FILTROS SEGÚN LOS DATOS --------------------------------- */

  /* Crea una "pastilla": una casilla de verificación oculta y su texto.
     Con CSS, la pastilla marcada se pinta en tinta (ver .pastilla en el CSS). */
  function crearPastilla(nombre, valor) {
    return $('<label>', { class: 'pastilla' })
      .append($('<input>', { type: 'checkbox', name: nombre, value: valor }))
      .append($('<span>').text(valor));
  }

  function prepararFiltros() {
    $.each(valoresUnicos('marca'), function (i, marca) {
      $('#filtro-marca').append(crearPastilla('marca', marca));
    });
    $.each(valoresUnicos('tipo'), function (i, tipo) {
      $('#filtro-tipo').append(crearPastilla('tipo', tipo));
    });

    /* Límites de los deslizadores, redondeados a cifras "limpias":
       el precio, a decenas de miles hacia fuera; la potencia, a decenas. */
    const precios = $.map(coches, function (coche) { return coche.precio; });
    const potencias = $.map(coches, function (coche) { return coche.potencia; });
    limites.precioMin = Math.floor(Math.min.apply(null, precios) / 10000) * 10000;
    limites.precioMax = Math.ceil(Math.max.apply(null, precios) / 10000) * 10000;
    limites.potenciaMin = Math.floor(Math.min.apply(null, potencias) / 10) * 10;
    limites.potenciaMax = Math.ceil(Math.max.apply(null, potencias) / 10) * 10;

    // De partida, el precio está al máximo y la potencia al mínimo: se ven todos los coches
    $precio.attr({ min: limites.precioMin, max: limites.precioMax, step: 10000 }).val(limites.precioMax);
    $potencia.attr({ min: limites.potenciaMin, max: limites.potenciaMax, step: 10 }).val(limites.potenciaMin);
  }

  // Texto junto a cada deslizador: "Hasta 450 000 €" y "Desde 510 CV"
  function actualizarValores() {
    $('#valor-precio').text('Hasta ' + NoctuaDatos.formatearPrecio($precio.val()));
    $('#valor-potencia').text('Desde ' + NoctuaDatos.formatearNumero($potencia.val()) + ' CV');
  }


  /* 3. CREAR LAS TARJETAS (una sola vez) -------------------------------------
     Al filtrar no se crean ni se borran tarjetas: solo se ocultan, se muestran
     y se cambian de orden. Así no se vuelven a descargar las fotos. */
  function crearTarjetas() {
    $.each(coches, function (i, coche) {
      // tarjeta-coche--fila: en el móvil, la tarjeta compacta (foto a la izquierda, ver el CSS)
      columnas[coche.id] = $('<div>', { class: 'col-12 col-md-6 col-xxl-4', 'data-animar': '' })
        .append(NoctuaDatos.crearTarjetaCoche(coche).addClass('tarjeta-coche--fila'))
        .appendTo($resultados);
    });
    $resultados.attr('aria-busy', 'false');
    NoctuaAnimaciones.observar($resultados.children());
  }


  /* 4. LEER LOS FILTROS Y FILTRAR ------------------------------------------- */

  // Recoge en un objeto lo que el usuario ha elegido en el formulario
  function leerFiltros() {
    return {
      texto: $.trim($buscar.val()),
      favoritos: $soloFavoritos.is(':checked'),
      // .map().get() convierte las casillas marcadas en un array con sus valores
      marcas: $formulario.find('[name="marca"]:checked').map(function () { return this.value; }).get(),
      tipos: $formulario.find('[name="tipo"]:checked').map(function () { return this.value; }).get(),
      estado: $formulario.find('[name="estado"]:checked').val(),
      precio: Number($precio.val()),
      potencia: Number($potencia.val()),
      orden: $orden.val()
    };
  }

  // ¿Cumple un coche todos los filtros?
  function cumple(coche, filtros) {
    // "Solo favoritos": el coche tiene que estar en la lista guardada
    if (filtros.favoritos && !NoctuaFavoritos.es(coche.id)) {
      return false;
    }
    // Búsqueda: cada palabra escrita debe aparecer en la marca, el modelo o el tipo
    if (filtros.texto) {
      const enQueBuscar = normalizar(coche.marca + ' ' + coche.modelo + ' ' + coche.tipo);
      // También sin espacios, para que "rs6" encuentre el "RS 6" y "amggt", el "AMG GT"
      const sinEspacios = enQueBuscar.replace(/\s+/g, '');
      const palabras = normalizar(filtros.texto).split(/\s+/);
      const todas = palabras.every(function (palabra) {
        return enQueBuscar.indexOf(palabra) !== -1 || sinEspacios.indexOf(palabra) !== -1;
      });
      if (!todas) {
        return false;
      }
    }
    // Las casillas sin marcar no filtran: si no hay ninguna marca elegida, valen todas
    if (filtros.marcas.length && $.inArray(coche.marca, filtros.marcas) === -1) {
      return false;
    }
    if (filtros.tipos.length && $.inArray(coche.tipo, filtros.tipos) === -1) {
      return false;
    }
    if (filtros.estado && coche.estado !== filtros.estado) {
      return false;
    }
    return coche.precio <= filtros.precio && coche.potencia >= filtros.potencia;
  }

  /* Devuelve una copia ordenada. sort() es estable: con "destacados", los
     destacados van primero y el resto conserva el orden del JSON. */
  function ordenar(lista, orden) {
    const criterios = {
      'destacados': function (a, b) { return b.destacado - a.destacado; },
      'precio-asc': function (a, b) { return a.precio - b.precio; },
      'precio-desc': function (a, b) { return b.precio - a.precio; },
      'potencia-desc': function (a, b) { return b.potencia - a.potencia; },
      'anio-desc': function (a, b) { return b.anio - a.anio; }
    };
    return lista.slice().sort(criterios[orden] || criterios.destacados);
  }

  // Cuántos grupos de filtros están en uso (para el número del botón "Filtros" en el móvil)
  function contarFiltrosActivos(filtros) {
    return [
      filtros.favoritos,
      filtros.texto !== '',
      filtros.marcas.length > 0,
      filtros.tipos.length > 0,
      filtros.estado !== '',
      filtros.precio < limites.precioMax,
      filtros.potencia > limites.potenciaMin
    ].filter(Boolean).length;
  }

  /* Vuelve a dibujar la animación de entrada de una columna. Quitar y poner la
     clase no basta: el navegador no lo notaría. Leer offsetWidth en medio le
     obliga a aplicar el cambio y la animación empieza de nuevo. */
  function animarEntrada($columna) {
    $columna.removeClass('entrando');
    void $columna[0].offsetWidth;
    $columna.addClass('entrando');
  }

  /* Aplica los filtros a las tarjetas.
     animar: 'nuevas' anima solo las tarjetas que aparecen; 'todas', todas
     (al cambiar el orden); sin valor, ninguna (al cargar la página). */
  function filtrar(animar) {
    const filtros = leerFiltros();
    visibles = ordenar($.grep(coches, function (coche) {
      return cumple(coche, filtros);
    }), filtros.orden);

    // Con otros filtros, la lista es otra: "Ver más" vuelve a empezar por los 6 primeros
    limite = POR_TANDA;
    pintar(animar);

    // Contador, aviso de "ningún coche" y botón del panel del móvil.
    // El contador dice siempre el total, aunque con "Ver más" se enseñen menos.
    const total = visibles.length;
    $contador.text(total === coches.length ? textoCoches(total) : total + ' de ' + textoCoches(coches.length));
    /* Si se piden los favoritos y no hay ninguno, el aviso explica cómo
       guardarlos; si los hay pero otros filtros los ocultan, sale el aviso
       de siempre ("Ningún coche cumple estos filtros"). */
    const sinNingunFavorito = filtros.favoritos && NoctuaFavoritos.total() === 0;
    $sinFavoritos.prop('hidden', !sinNingunFavorito);
    $sinResultados.prop('hidden', total > 0 || sinNingunFavorito);
    $('#ver-resultados').text(total === 0 ? 'Ningún coche con estos filtros' : 'Ver ' + textoCoches(total));

    const activos = contarFiltrosActivos(filtros);
    $('#filtros-activos').text(activos).prop('hidden', activos === 0);

    actualizarDireccion(filtros);
  }

  /* Enseña en la rejilla los coches de "visibles", en su orden.
     En móvil y tablet, solo hasta el límite de "Ver más"; en escritorio, todos. */
  function pintar(animar) {
    const cuantos = pantallaPequena.matches ? Math.min(limite, visibles.length) : visibles.length;

    // Primero ocultamos todas y después mostramos las que tocan, en su orden.
    // appendTo mueve la columna al final: así quedan ordenadas sin crear nada nuevo.
    const estabanOcultas = {};
    $.each(coches, function (i, coche) {
      estabanOcultas[coche.id] = columnas[coche.id].prop('hidden');
      columnas[coche.id].prop('hidden', true);
    });
    $.each(visibles.slice(0, cuantos), function (i, coche) {
      const $columna = columnas[coche.id].prop('hidden', false).appendTo($resultados);
      if (animar === 'todas' || (animar === 'nuevas' && estabanOcultas[coche.id])) {
        animarEntrada($columna);
      }
    });

    // Botón "Ver más": cuántos coches enseñará y cuántos quedan por ver
    const quedan = visibles.length - cuantos;
    $('#caja-ver-mas').prop('hidden', quedan <= 0);
    $('#ver-mas').text('Ver ' + Math.min(POR_TANDA, quedan) + ' más (' +
      (quedan === 1 ? 'queda 1' : 'quedan ' + quedan) + ')');
  }

  /* "Ver más": seis coches más. El foco pasa al primero de los nuevos, para
     que quien usa el teclado siga leyendo desde ahí y no vuelva a empezar. */
  function verMas() {
    const primeroNuevo = limite;
    limite += POR_TANDA;
    pintar('nuevas');
    columnas[visibles[primeroNuevo].id].find('a').first().trigger('focus');
  }


  /* 5. FILTROS EN LA DIRECCIÓN (URL) -----------------------------------------
     URLSearchParams lee y escribe la parte "?marca=Porsche&tipo=SUV" de la URL.
     history.replaceState cambia la dirección sin recargar la página ni añadir
     un paso al historial (el botón "Atrás" sigue llevando a la página anterior). */
  function actualizarDireccion(filtros) {
    const parametros = new URLSearchParams();
    if (filtros.favoritos) { parametros.set('favoritos', '1'); }
    if (filtros.texto) { parametros.set('q', filtros.texto); }
    $.each(filtros.marcas, function (i, marca) { parametros.append('marca', marca); });
    $.each(filtros.tipos, function (i, tipo) { parametros.append('tipo', tipo); });
    if (filtros.estado) { parametros.set('estado', filtros.estado); }
    if (filtros.precio < limites.precioMax) { parametros.set('precio', filtros.precio); }
    if (filtros.potencia > limites.potenciaMin) { parametros.set('potencia', filtros.potencia); }
    if (filtros.orden !== 'destacados') { parametros.set('orden', filtros.orden); }

    const consulta = parametros.toString();
    try {
      window.history.replaceState(null, '', window.location.pathname + (consulta ? '?' + consulta : ''));
    } catch (error) {
      // Algún navegador antiguo no lo permite en file://: el catálogo funciona igual
    }
  }

  // Al cargar la página, marca en el formulario los filtros que vengan en la URL
  function leerDireccion() {
    const parametros = new URLSearchParams(window.location.search);

    $buscadores.val(parametros.get('q') || '');
    // Sin localStorage no hay favoritos: ?favoritos=1 no se tiene en cuenta
    $soloFavoritos.prop('checked', NoctuaFavoritos.disponible && parametros.get('favoritos') === '1');

    /* Para marcar las casillas comparamos con .filter() en vez de construir un
       selector con el valor de la URL: así ningún texto de la URL se interpreta
       como código del selector. */
    $.each(['marca', 'tipo'], function (i, nombre) {
      const elegidos = parametros.getAll(nombre);
      $formulario.find('[name="' + nombre + '"]').filter(function () {
        return $.inArray(this.value, elegidos) !== -1;
      }).prop('checked', true);
    });

    const estado = parametros.get('estado');
    $formulario.find('[name="estado"]').filter(function () {
      return this.value === estado;
    }).prop('checked', true);

    /* Solo aceptamos números: con un texto (?precio=abc), el navegador pondría el
       deslizador en su punto medio y ocultaría coches sin motivo. Los números
       fuera de los límites sí los ajusta solo el navegador al mínimo o al máximo. */
    $.each([[$precio, 'precio'], [$potencia, 'potencia']], function (i, par) {
      const valor = parametros.get(par[1]);
      if (valor !== null && valor.trim() !== '' && isFinite(valor)) {
        par[0].val(valor);
      }
    });

    const orden = parametros.get('orden');
    if ($orden.find('option').filter(function () { return this.value === orden; }).length) {
      $orden.val(orden);
    }
  }

  // Deja todos los filtros como al principio
  function borrarFiltros() {
    $buscadores.val('');
    $formulario.find('[name="favoritos"], [name="marca"], [name="tipo"]').prop('checked', false);
    $formulario.find('[name="estado"][value=""]').prop('checked', true);
    $precio.val(limites.precioMax);
    $potencia.val(limites.potenciaMin);
    actualizarValores();
    filtrar('nuevas');
  }


  /* 6. EVENTOS --------------------------------------------------------------- */
  function escucharEventos() {
    // 'input' salta con cada letra que se escribe: el filtro actúa mientras escribes.
    // Lo escrito en un buscador se copia al otro, para que los dos digan siempre lo mismo.
    $buscadores.on('input', function () {
      $buscadores.not(this).val(this.value);
      filtrar('nuevas');
    });
    // El buscador del móvil está fuera del formulario: Intro no hace nada, pero cierra el teclado
    $('#buscar-movil').on('keydown', function (evento) {
      if (evento.key === 'Enter') {
        this.blur();
      }
    });

    // Delegación de eventos: un solo manejador en el formulario para todas las casillas,
    // también las que se han creado con jQuery después de cargar la página
    $formulario.on('change', '[name="favoritos"], [name="marca"], [name="tipo"], [name="estado"]', function () {
      filtrar('nuevas');
    });

    /* La lista de favoritos ha cambiado (un corazón de esta página o de
       otra pestaña). Con "Solo favoritos" marcado hay que volver a filtrar:
       el coche que se acaba de quitar desaparece. Si el foco estaba en su
       corazón, se quedaría en un elemento oculto: lo pasamos al contador,
       que además anuncia cuántos coches quedan. */
    $(document).on('noctua:favoritos', function () {
      if (!$soloFavoritos.is(':checked')) {
        return;
      }
      const $foco = $(document.activeElement);
      filtrar('nuevas');
      if ($foco.closest('[hidden]').length) {
        $contador.attr('tabindex', '-1').trigger('focus');
      }
    });

    // Los deslizadores avisan mientras se arrastran ('input'), no solo al soltar
    $precio.add($potencia).on('input', function () {
      actualizarValores();
      filtrar('nuevas');
    });

    $orden.on('change', function () {
      filtrar('todas');
    });

    // Pulsar Intro en el buscador no debe recargar la página
    $formulario.on('submit', function (evento) {
      evento.preventDefault();
    });

    $('.js-borrar-filtros').on('click', borrarFiltros);

    $('#ver-mas').on('click', verMas);

    // Al pasar de móvil a escritorio (o al revés), se enseñan todos o solo los del límite
    pantallaPequena.addEventListener('change', function () {
      pintar();
    });
  }


  /* 7. INICIO: cargar los datos y montar el catálogo -------------------------- */
  NoctuaDatos.coches()
    .done(function (datos) {
      coches = datos;
      // El filtro de favoritos solo se enseña si el navegador deja guardarlos
      $('#filtro-favoritos').prop('hidden', !NoctuaFavoritos.disponible);
      prepararFiltros();
      leerDireccion();
      actualizarValores();
      crearTarjetas();
      filtrar();
      escucharEventos();
    })
    .fail(function () {
      $contador.text('No hemos podido cargar el catálogo. Inténtalo de nuevo en unos minutos.');
      $resultados.attr('aria-busy', 'false');
    });
});
