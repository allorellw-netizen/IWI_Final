/* ==========================================================================
   Noctua Automóviles · Contacto (jQuery)
   - Formulario validado con js/formularios.js (el mismo del alquiler en la ficha)
   - Desplegable de coches creado a partir de data/coches.json
   - Regla propia: para pedir información o un alquiler hay que elegir un coche
   - Contador de caracteres del mensaje
   - La dirección puede traer el coche y el motivo ya elegidos:
     contacto.html?coche=ferrari-roma&motivo=alquiler
   - Al enviarlo, un resumen sustituye al formulario (no hay servidor)
   ========================================================================== */

$(function () {
  'use strict';

  const $formulario = $('#formulario-contacto');
  const $motivo = $('#contacto-motivo');
  const $coche = $('#contacto-coche');
  const $mensaje = $('#contacto-mensaje');
  const $ayuda = $('#contacto-mensaje-ayuda');
  const MAXIMO = Number($mensaje.attr('maxlength'));
  const parametros = new URLSearchParams(window.location.search);


  /* 1. VALIDACIÓN ------------------------------------------------------------ */

  /* Regla propia de este formulario: si el motivo es pedir información o un
     alquiler, hay que decir de qué coche. js/formularios.js la llama después de
     sus comprobaciones generales (obligatorio, correo, teléfono…). */
  const MENSAJES_COCHE = {
    informacion: 'Elige el coche por el que quieres preguntar.',
    alquiler: 'Elige el coche que quieres alquilar.'
  };
  const opciones = {
    validarExtra: function ($campo) {
      if ($campo.is($coche) && !$coche.val() && MENSAJES_COCHE[$motivo.val()]) {
        return MENSAJES_COCHE[$motivo.val()];
      }
      return '';
    },
    alEnviar: function (datos) {
      mostrarConfirmacion(datos);
    }
  };
  NoctuaFormularios.preparar($formulario, opciones);

  // Si cambia el motivo y el formulario ya se intentó enviar, el coche se vuelve a comprobar
  $motivo.on('change', function () {
    if ($formulario.data('intentado')) {
      NoctuaFormularios.validar($coche, opciones);
    }
  });


  /* 2. CONTADOR DE CARACTERES ------------------------------------------------- */

  // "Te quedan 940 caracteres." Cuando quedan pocos, se resalta.
  function actualizarContador() {
    const quedan = MAXIMO - $mensaje.val().length;
    $ayuda.text(quedan === 1 ? 'Te queda 1 carácter.' : 'Te quedan ' + NoctuaDatos.formatearNumero(quedan) + ' caracteres.')
      .toggleClass('campo-ayuda--aviso', quedan < 100);
  }
  $mensaje.on('input', actualizarContador);
  actualizarContador();


  /* 3. DESPLEGABLE DE COCHES -------------------------------------------------- */

  // Un grupo (<optgroup>) por marca, en orden alfabético, como en el comparador
  function rellenarCoches(coches) {
    const marcas = [];
    $.each(coches, function (i, coche) {
      if ($.inArray(coche.marca, marcas) === -1) {
        marcas.push(coche.marca);
      }
    });
    marcas.sort(function (a, b) { return a.localeCompare(b, 'es'); });

    $.each(marcas, function (i, marca) {
      const $grupo = $('<optgroup>', { label: marca }).appendTo($coche);
      $.each(coches, function (j, coche) {
        if (coche.marca === marca) {
          // El texto de la opción lleva la marca: es lo que se lee en el resumen final
          $('<option>', { value: coche.id }).text(coche.marca + ' ' + coche.modelo).appendTo($grupo);
        }
      });
    });
  }

  /* Elige el valor que llega en la dirección, si existe en el desplegable.
     Se compara con .filter() y no se mete el texto de la URL en un selector. */
  function elegirDesdeDireccion($desplegable, nombre) {
    const pedido = parametros.get(nombre);
    if (pedido && $desplegable.find('option').filter(function () { return this.value === pedido; }).length) {
      $desplegable.val(pedido);
    }
  }

  elegirDesdeDireccion($motivo, 'motivo');
  NoctuaDatos.coches().done(function (coches) {
    rellenarCoches(coches);
    elegirDesdeDireccion($coche, 'coche');
  });
  // Si los coches no cargan, el formulario funciona igual con "Ninguno en concreto"


  /* 4. CONFIRMACIÓN ----------------------------------------------------------- */

  /* El formulario no se envía a ningún servidor (es un proyecto académico):
     en su lugar mostramos un resumen de lo que se ha "enviado". */
  function mostrarConfirmacion(datos) {
    const nombrePila = datos.nombre.split(' ')[0];
    const elCoche = datos.coche ? 'el ' + $coche.find('option:selected').text() : '';

    // Una frase para cada motivo: "Hemos recibido tu solicitud para alquilar el Ferrari Roma."
    const recibido = {
      informacion: 'tu consulta sobre ' + elCoche,
      alquiler: 'tu solicitud para alquilar ' + elCoche,
      tasacion: 'tu solicitud de tasación',
      venta: 'tu propuesta de venta',
      otro: elCoche ? 'tu mensaje sobre ' + elCoche : 'tu mensaje'
    }[datos.motivo];
    const respuesta = 'Te escribiremos a ' + datos.correo +
      (datos.telefono ? ' o te llamaremos al ' + datos.telefono : '');

    const $confirmacion = $('<div>', { class: 'reserva__confirmacion', tabindex: '-1', role: 'status' })
      .append($('<span>', { class: 'reserva__icono', 'aria-hidden': 'true' }).text('✓'))
      .append($('<h2>', { class: 'contacto__titulo' }).text('¡Gracias, ' + nombrePila + '!'))
      .append($('<p>').text('Hemos recibido ' + recibido + '. ' + respuesta + ' en menos de 24 horas laborables.'))
      .append($('<p>', { class: 'texto-secundario' }).text('Proyecto académico: estos datos no se envían ni se guardan en ningún sitio.'));

    $('#caja-contacto').empty().append($confirmacion);
    // Llevamos el foco al mensaje para que el lector de pantalla lo lea y el usuario lo vea
    $confirmacion.trigger('focus');
  }
});
