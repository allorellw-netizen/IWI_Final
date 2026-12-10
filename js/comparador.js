/* ==========================================================================
   Noctua Automóviles · Comparador (jQuery)
   - Dos desplegables para elegir los coches (opciones creadas desde coches.json)
   - Siete datos cara a cara con barras que crecen desde el centro
   - El mejor de cada dato, en naranja, y un resumen de quién gana en más datos
   - La elección se guarda en la dirección: comparador.html?coches=id1,id2
     (la ficha de un coche enlaza aquí con ?coches=id: llega un solo coche y
     le proponemos como rival el más parecido)
   ========================================================================== */

$(function () {
  'use strict';

  const $cocheA = $('#coche-a');
  const $cocheB = $('#coche-b');
  const $datos = $('#datos');

  /* Los datos que se comparan. "valor" saca la cifra de un coche;
     menorEsMejor: en el 0-100, el peso, los kg por CV y el precio gana la cifra más baja. */
  const DATOS = [
    { nombre: 'Potencia', unidad: 'CV', valor: function (c) { return c.potencia; } },
    { nombre: 'Par máximo', unidad: 'Nm', valor: function (c) { return c.par; } },
    { nombre: 'De 0 a 100 km/h', unidad: 's', decimales: 1, menorEsMejor: true, valor: function (c) { return c.aceleracion; } },
    { nombre: 'Velocidad máxima', unidad: 'km/h', valor: function (c) { return c.velocidadMaxima; } },
    { nombre: 'Peso', unidad: 'kg', menorEsMejor: true, valor: function (c) { return c.peso; } },
    { nombre: 'Kilos por CV', unidad: 'kg/CV', decimales: 2, menorEsMejor: true, valor: function (c) { return c.peso / c.potencia; } },
    { nombre: 'Precio', unidad: '€', menorEsMejor: true, valor: function (c) { return c.precio; } }
  ];

  let coches = [];
  const porId = {}; // acceso rápido a un coche por su id


  /* 1. UTILIDADES ------------------------------------------------------------ */

  /* Redondea al número de decimales del dato. Comparamos los valores ya
     redondeados: si en pantalla se ve "1,77" en los dos, es un empate. */
  function redondear(numero, decimales) {
    const factor = Math.pow(10, decimales || 0);
    return Math.round(numero * factor) / factor;
  }

  /* "510 CV", "3,4 s", "2,90 kg/CV", "244 900 €" (formato de la RAE).
     Entre la cifra y la unidad, un espacio que no se parte ( ): la
     unidad nunca se queda sola al principio de la línea siguiente. */
  function formatear(numero, dato) {
    const texto = dato.decimales ? redondear(numero, dato.decimales).toFixed(dato.decimales) : Math.round(numero);
    return NoctuaDatos.formatearNumero(texto) + ' ' + dato.unidad;
  }

  function nombre(coche) {
    return coche.marca + ' ' + coche.modelo;
  }


  /* 2. PREPARAR LA PÁGINA (una sola vez) ------------------------------------- */

  // Desplegables con un grupo (<optgroup>) por marca
  function rellenarDesplegables() {
    const marcas = [];
    $.each(coches, function (i, coche) {
      if ($.inArray(coche.marca, marcas) === -1) {
        marcas.push(coche.marca);
      }
    });
    marcas.sort(function (a, b) { return a.localeCompare(b, 'es'); });

    $.each([$cocheA, $cocheB], function (i, $desplegable) {
      $.each(marcas, function (j, marca) {
        const $grupo = $('<optgroup>', { label: marca }).appendTo($desplegable);
        $.each(coches, function (k, coche) {
          if (coche.marca === marca) {
            $('<option>', { value: coche.id }).text(coche.modelo).appendTo($grupo);
          }
        });
      });
    });
  }

  /* El máximo de cada dato en todo el catálogo: las barras miden el valor
     frente a ese máximo, así una barra significa lo mismo en cualquier pareja. */
  function calcularMaximos() {
    $.each(DATOS, function (i, dato) {
      dato.maximo = Math.max.apply(null, $.map(coches, dato.valor));
    });
  }

  /* Una fila por dato: nombre, y a cada lado el valor y su barra.
     El texto oculto (visually-hidden) dice a quién es cada valor: el lector
     de pantalla lee "Porsche 911 GT3: 510 CV" y no solo "510 CV". */
  function crearFilas() {
    $.each(DATOS, function (i, dato) {
      const $fila = $('<div>', { class: 'duelo__fila', 'data-animar': '' });
      $('<p>', { class: 'duelo__dato' }).text(dato.nombre).appendTo($fila);

      $.each(['a', 'b'], function (j, lado) {
        $('<div>', { class: 'duelo__lado duelo__lado--' + lado })
          .append($('<p>', { class: 'duelo__valor cifra' })
            .append($('<span>', { class: 'visually-hidden duelo__quien' }))
            .append($('<span>', { class: 'duelo__cifra' }))
            // Visualmente, el mejor se ve en naranja y con ✓; para el lector de pantalla, este texto
            .append($('<span>', { class: 'visually-hidden duelo__mejor' })))
          .append($('<div>', { class: 'duelo__barra', 'aria-hidden': 'true' })
            .append($('<span>', { class: 'duelo__relleno' })))
          .appendTo($fila);
      });

      $('<p>', { class: 'duelo__diferencia' }).appendTo($fila);
      $fila.appendTo($datos);
    });
  }


  /* 3. MOSTRAR LA COMPARACIÓN ------------------------------------------------- */

  // Cabecera de un coche: foto, marca y estado, modelo con enlace a la ficha, y precio
  function pintarCabecera($cabecera, coche) {
    $cabecera.empty()
      .append($('<div>', { class: 'duelo__foto' })
        .append(NoctuaDatos.crearImagen(coche.fotos[0], '(min-width: 992px) 40vw, 50vw')))
      .append($('<p>', { class: 'duelo__marca' }).text(coche.marca + ' · ' + coche.estado))
      .append($('<h2>', { class: 'duelo__modelo' })
        .append(NoctuaDatos.escribirSinCortes($('<a>', { href: 'coche.html?id=' + encodeURIComponent(coche.id) }), coche.modelo)))
      .append($('<p>', { class: 'duelo__precio cifra' }).text(NoctuaDatos.formatearPrecio(coche.precio)));

    // Animación corta de entrada (la misma que las tarjetas del catálogo)
    $cabecera.removeClass('entrando');
    void $cabecera[0].offsetWidth; // obliga al navegador a aplicar el cambio antes de volver a poner la clase
    $cabecera.addClass('entrando');
  }

  function comparar() {
    const a = porId[$cocheA.val()];
    const b = porId[$cocheB.val()];

    // Un coche no se puede comparar consigo mismo: en cada desplegable se
    // desactiva la opción elegida en el otro
    $cocheA.find('option').prop('disabled', false).filter(function () { return this.value === b.id; }).prop('disabled', true);
    $cocheB.find('option').prop('disabled', false).filter(function () { return this.value === a.id; }).prop('disabled', true);

    pintarCabecera($('#cabecera-a'), a);
    pintarCabecera($('#cabecera-b'), b);

    const victorias = { a: 0, b: 0 };

    $datos.children().each(function (i) {
      const dato = DATOS[i];
      const $fila = $(this);
      const valores = { a: dato.valor(a), b: dato.valor(b) };
      const redondeados = { a: redondear(valores.a, dato.decimales), b: redondear(valores.b, dato.decimales) };

      // ¿Quién gana este dato? (null si empatan)
      let ganador = null;
      if (redondeados.a !== redondeados.b) {
        const aEsMayor = redondeados.a > redondeados.b;
        ganador = (aEsMayor !== Boolean(dato.menorEsMejor)) ? 'a' : 'b';
        victorias[ganador]++;
      }

      $.each({ a: a, b: b }, function (lado, coche) {
        const $lado = $fila.find('.duelo__lado--' + lado);
        $lado.toggleClass('duelo__lado--gana', ganador === lado);
        $lado.find('.duelo__quien').text(nombre(coche) + ': ');
        $lado.find('.duelo__cifra').text(formatear(valores[lado], dato));
        $lado.find('.duelo__mejor').text(ganador === lado ? ' (mejor)' : '');
        /* La barra es un rectángulo a todo el ancho que se encoge con transform: scaleX().
           El valor va en la variable CSS --proporcion (de 0 a 1); el CSS anima el cambio. */
        $lado.find('.duelo__relleno').css('--proporcion', (valores[lado] / dato.maximo).toFixed(4));
      });

      $fila.find('.duelo__diferencia').text(ganador
        ? 'Diferencia: ' + formatear(Math.abs(redondeados.a - redondeados.b), dato)
        : 'Empate');
    });

    pintarResumen(a, b, victorias);
    actualizarDireccion(a, b);
  }

  /* Quién gana en más datos. En pantalla, un marco verde en la foto del ganador
     (clase duelo__coche--gana; con empate, ninguno). Para el lector de pantalla,
     el texto oculto de #resumen: "El Ferrari 296 GTB es mejor en 5 de los 7 datos." */
  function pintarResumen(a, b, victorias) {
    const total = DATOS.length;
    $('#cabecera-a').toggleClass('duelo__coche--gana', victorias.a > victorias.b);
    $('#cabecera-b').toggleClass('duelo__coche--gana', victorias.b > victorias.a);

    if (victorias.a === victorias.b) {
      $('#resumen').text('Empate: cada uno es mejor en ' + victorias.a + ' de los ' + total + ' datos.');
      return;
    }
    const ganador = victorias.a > victorias.b ? a : b;
    $('#resumen').text('El ' + nombre(ganador) + ' es mejor en ' + Math.max(victorias.a, victorias.b) + ' de los ' + total + ' datos.');
  }


  /* 4. LA ELECCIÓN EN LA DIRECCIÓN -------------------------------------------- */

  function actualizarDireccion(a, b) {
    try {
      window.history.replaceState(null, '', window.location.pathname + '?coches=' + encodeURIComponent(a.id + ',' + b.id));
    } catch (error) {
      // Algún navegador antiguo no lo permite en file://: el comparador funciona igual
    }
  }

  /* Elige los coches de partida:
     - ?coches=a,b  → esos dos (si existen y son distintos)
     - ?coches=a    → ese y, como rival, el más parecido
     - sin nada     → el primer destacado y su rival más parecido */
  function elegirIniciales() {
    const pedidos = (new URLSearchParams(window.location.search).get('coches') || '').split(',');
    const validos = $.grep(pedidos, function (id) { return porId[id]; });

    const primero = porId[validos[0]] || $.grep(coches, function (c) { return c.destacado; })[0] || coches[0];
    let segundo = porId[validos[1]];
    if (!segundo || segundo.id === primero.id) {
      segundo = NoctuaDatos.cochesParecidos(primero, coches)[0];
    }
    $cocheA.val(primero.id);
    $cocheB.val(segundo.id);
  }


  /* 5. EVENTOS E INICIO ------------------------------------------------------- */
  NoctuaDatos.coches()
    .done(function (datos) {
      coches = datos;
      $.each(coches, function (i, coche) { porId[coche.id] = coche; });

      rellenarDesplegables();
      calcularMaximos();
      crearFilas();
      elegirIniciales();
      comparar();
      NoctuaAnimaciones.observar($datos.children());

      $cocheA.add($cocheB).on('change', comparar);

      $('#intercambiar').on('click', function () {
        const anterior = $cocheA.val();
        const nuevo = $cocheB.val();
        /* Antes hay que reactivar todas las opciones: el coche que pasa al primer
           desplegable estaba desactivado en él, y jQuery no devuelve el valor de
           una opción desactivada (.val() daría null). comparar() las vuelve a
           desactivar como corresponda. */
        $cocheA.add($cocheB).find('option').prop('disabled', false);
        $cocheA.val(nuevo);
        $cocheB.val(anterior);
        comparar();
      });

      $('#eleccion').on('submit', function (evento) {
        evento.preventDefault();
      });
    })
    .fail(function () {
      // Si fallan los datos, el aviso sí se ve
      $('#resumen').removeClass('visually-hidden').text('No hemos podido cargar los coches. Inténtalo de nuevo en unos minutos.');
    });
});
