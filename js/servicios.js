/* ==========================================================================
   Noctua Automóviles · Servicios (jQuery)
   - Calculadora de financiación: desplegable de coches (desde coches.json),
     entrada y plazo con deslizadores, y la cuota con el sistema francés
     (la fórmula está en js/datos.js: NoctuaDatos.calcularCuota)
   - La dirección puede traer el coche ya elegido:
     servicios.html?coche=porsche-911-gt3#financiacion
   - Cita en el taller asociado: validación con js/formularios.js (con la
     regla nueva de la matrícula) y una regla propia para el código NOCTUA10
   ========================================================================== */

$(function () {
  'use strict';

  const parametros = new URLSearchParams(window.location.search);
  const formatearPrecio = NoctuaDatos.formatearPrecio;

  /* Rellena un desplegable con los coches: un grupo (<optgroup>) por marca,
     en orden alfabético, como en Contacto y el comparador. */
  function rellenarCoches($desplegable, coches) {
    const marcas = [];
    $.each(coches, function (i, coche) {
      if ($.inArray(coche.marca, marcas) === -1) {
        marcas.push(coche.marca);
      }
    });
    marcas.sort(function (a, b) { return a.localeCompare(b, 'es'); });

    $.each(marcas, function (i, marca) {
      const $grupo = $('<optgroup>', { label: marca }).appendTo($desplegable);
      $.each(coches, function (j, coche) {
        if (coche.marca === marca) {
          $('<option>', { value: coche.id }).text(coche.marca + ' ' + coche.modelo).appendTo($grupo);
        }
      });
    });
  }


  /* 1. CALCULADORA DE FINANCIACIÓN -------------------------------------------- */
  const $coche = $('#calculadora-coche');
  const $entrada = $('#calculadora-entrada');
  const $plazo = $('#calculadora-plazo');
  const $pedir = $('#calculadora-pedir');
  const cochesPorId = {};

  // Los límites de los deslizadores salen de las condiciones de js/datos.js
  const condiciones = NoctuaDatos.FINANCIACION;
  $entrada.attr({ min: 0, max: condiciones.entradaMaxima }).val(condiciones.entrada);
  $plazo.attr({ min: condiciones.plazoMinimo, max: condiciones.plazoMaximo }).val(condiciones.plazo);

  function calcular() {
    const coche = cochesPorId[$coche.val()];
    const porcentaje = Number($entrada.val());
    const meses = Number($plazo.val());
    $('#calculadora-plazo-valor').text(meses + ' meses');
    $plazo.attr('aria-valuetext', meses + ' meses');
    if (!coche) {
      return;
    }

    const resultado = NoctuaDatos.calcularCuota(coche.precio, porcentaje, meses);
    // Junto a la etiqueta, "20 %"; el lector de pantalla oye también el importe
    $('#calculadora-entrada-valor').text(porcentaje + ' %');
    $entrada.attr('aria-valuetext', porcentaje + ' % del precio, ' + formatearPrecio(resultado.entrada));

    $('#calculadora-cuota').text(formatearPrecio(resultado.cuota) + ' al mes');
    $('#calculadora-entrada-importe').text(formatearPrecio(resultado.entrada));
    $('#calculadora-financiado').text(formatearPrecio(resultado.financiado));
    $('#calculadora-total').text(formatearPrecio(resultado.total));
    // El botón lleva a Contacto con el coche ya elegido
    $pedir.attr('href', 'contacto.html?coche=' + encodeURIComponent(coche.id) + '&motivo=informacion');
  }

  NoctuaDatos.coches()
    .done(function (coches) {
      $.each(coches, function (i, coche) {
        cochesPorId[coche.id] = coche;
      });
      rellenarCoches($coche, coches);
      rellenarCoches($('#taller-coche'), coches);
      $('<option>', { value: 'otro' }).text('Otro coche').appendTo('#taller-coche');

      /* El coche de la dirección (?coche=porsche-911-gt3), si existe. Se compara
         con .filter(), como en Contacto: el texto de la URL nunca entra en un
         selector. Si no llega ninguno, se queda el primero de la lista. */
      const pedido = parametros.get('coche');
      if (pedido && $coche.find('option').filter(function () { return this.value === pedido; }).length) {
        $coche.val(pedido);
      }
      calcular();
    })
    .fail(function () {
      $('#calculadora-cuota').text('No hemos podido cargar los coches');
    });

  // 'input' salta mientras se arrastra el deslizador; 'change', al elegir otro coche
  $entrada.add($plazo).on('input change', calcular);
  $coche.on('change', calcular);
  $('#calculadora').on('submit', function (evento) {
    evento.preventDefault();
  });


  /* 2. CITA EN EL TALLER ASOCIADO -------------------------------------------- */
  const $formulario = $('#formulario-taller');
  const $fecha = $('#taller-fecha');
  const $codigo = $('#taller-codigo');
  const CODIGO = 'NOCTUA10';

  // El día de la cita: de mañana a 60 días vista, con la fecha local (como el alquiler de la ficha)
  const manana = NoctuaDatos.sumarDias(NoctuaDatos.fechaIso(new Date()), 1);
  $fecha.attr({ min: manana, max: NoctuaDatos.sumarDias(manana, 59) });

  // ¿El código es el de los clientes? Sin distinguir mayúsculas ni espacios de más
  function codigoValido(texto) {
    return $.trim(texto).toUpperCase() === CODIGO;
  }

  const opciones = {
    /* Regla propia de esta página: el código es opcional, pero si se escribe
       tiene que ser NOCTUA10. js/formularios.js la llama después de sus
       comprobaciones generales (también si el campo está vacío). */
    validarExtra: function ($campo) {
      if ($campo.is($codigo) && $.trim($codigo.val()) !== '' && !codigoValido($codigo.val())) {
        return 'Este código no es válido. Revisa que lo has escrito bien o deja el campo vacío.';
      }
      return '';
    },
    alEnviar: function (datos) {
      mostrarConfirmacion(datos);
    }
  };
  NoctuaFormularios.preparar($formulario, opciones);

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  // Cómo se dice cada servicio en la frase de confirmación
  const SERVICIOS = {
    mantenimiento: 'el mantenimiento',
    frenos: 'la revisión de los frenos',
    neumaticos: 'el cambio de neumáticos',
    itv: 'la preparación de la ITV'
  };

  /* El formulario no se envía a ningún servidor (es un proyecto académico):
     mostramos en su lugar un resumen de la cita. */
  function mostrarConfirmacion(datos) {
    const nombrePila = datos.nombre.split(' ')[0];
    const coche = datos.coche === 'otro' ? 'tu coche' : 'tu ' + $('#taller-coche option:selected').text();
    // La matrícula, en mayúsculas y con un espacio: "1234-bcd" → "1234 BCD"
    const matricula = datos.matricula.toUpperCase().replace(/^(\d{4})[ -]?/, '$1 ');
    const dia = DIAS[NoctuaDatos.aFecha(datos.fecha).getDay()] + ' ' + NoctuaDatos.formatearFecha(datos.fecha);

    const $confirmacion = $('<div>', { class: 'reserva__confirmacion', tabindex: '-1', role: 'status' })
      .append($('<span>', { class: 'reserva__icono', 'aria-hidden': 'true' }).text('✓'))
      .append($('<h2>', { class: 'contacto__titulo' }).text('¡Gracias, ' + nombrePila + '!'))
      .append($('<p>').text('Hemos pasado tu solicitud a Taller Mochuelo: ' + SERVICIOS[datos.servicio] + ' de ' + coche +
        ' (' + matricula + ') el ' + dia + '. Te llamarán al ' + datos.telefono + ' para confirmar la hora.'));
    if (codigoValido(datos.codigo)) {
      $confirmacion.append($('<p>', { class: 'codigo-descuento codigo-descuento--aplicado' }).text('Descuento del 10 % aplicado'));
    }
    $confirmacion.append($('<p>', { class: 'texto-secundario' }).text('Proyecto académico: estos datos no se envían ni se guardan en ningún sitio.'));

    $('#caja-taller').empty().append($confirmacion);
    // Llevamos el foco al mensaje para que el lector de pantalla lo lea y el usuario lo vea
    $confirmacion.trigger('focus');
  }
});
