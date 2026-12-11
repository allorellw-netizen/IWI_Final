/* ==========================================================================
   Noctua Automóviles · Validación de formularios (jQuery)
   La usan el alquiler (ficha de coche), el formulario de contacto y la cita
   en el taller asociado (Servicios).

   Cómo se usa:
     NoctuaFormularios.preparar($('#mi-formulario'), {
       validarExtra: function ($campo) { return 'mensaje' o ''; },  // opcional
       alEnviar: function (datos) { ... }   // datos = { nombre: '...', ... }
     });

   Las reglas salen de los atributos HTML de cada campo:
     required                 obligatorio (en una casilla: que esté marcada)
     type="email"             correo con formato válido
     data-validar="telefono"  teléfono español de 9 cifras (con o sin +34)
     data-validar="matricula" matrícula española actual (1234 BCD)
     minlength                número mínimo de caracteres
     type="date" con min/max  fecha dentro del intervalo

   ¿Por qué no usamos la validación del navegador? Con novalidate la
   desactivamos: sus mensajes cambian de idioma y de aspecto en cada
   navegador. Así los mensajes son nuestros e iguales en todos.
   ========================================================================== */

const NoctuaFormularios = (function () {
  'use strict';

  /* Correo: algo@algo.algo (sin espacios). Es una comprobación de formato:
     no puede saber si el correo existe de verdad. */
  const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* Teléfono español: 9 cifras que empiezan por 6, 7, 8 o 9, con el prefijo
     +34 o 0034 opcional. Antes quitamos espacios, puntos y guiones. */
  const PATRON_TELEFONO = /^(\+34|0034)?[6-9]\d{8}$/;

  /* Matrícula española actual (desde el año 2000): 4 cifras y 3 letras, por
     ejemplo 1234 BCD. Las letras son solo consonantes: no se usan las vocales
     ni la Ñ ni la Q (se confunden con otras letras o con números). Entre las
     cifras y las letras se acepta un espacio, un guion o nada. Antes de
     comprobarla se pasa a mayúsculas: "1234 bcd" también vale. */
  const PATRON_MATRICULA = /^\d{4}[ -]?[BCDFGHJKLMNPRSTVWXYZ]{3}$/;

  // Devuelve el mensaje de error de un campo, o '' si es correcto
  function comprobar($campo, validarExtra) {
    const campo = $campo[0];
    const valor = $.trim($campo.val());

    if (campo.type === 'checkbox') {
      if ($campo.prop('required') && !campo.checked) {
        return $campo.data('mensaje') || 'Tienes que marcar esta casilla para continuar.';
      }
      return validarExtra ? validarExtra($campo) : '';
    }

    if (valor === '') {
      if ($campo.prop('required')) {
        return $campo.data('mensaje') || 'Este campo es obligatorio.';
      }
      /* Un campo opcional vacío es correcto… salvo que la regla propia de la
         página diga otra cosa (p. ej. en Contacto, el coche pasa a ser
         obligatorio si el motivo es alquilar un coche). */
      return validarExtra ? validarExtra($campo) : '';
    }

    const minimo = Number($campo.attr('minlength'));
    if (minimo && valor.length < minimo) {
      return 'Escribe al menos ' + minimo + ' caracteres.';
    }
    if (campo.type === 'email' && !PATRON_CORREO.test(valor)) {
      return 'Escribe un correo válido, por ejemplo nombre@correo.es.';
    }
    if ($campo.data('validar') === 'telefono' && !PATRON_TELEFONO.test(valor.replace(/[\s.-]/g, ''))) {
      return 'Escribe un teléfono de 9 cifras, por ejemplo 612 345 678.';
    }
    if ($campo.data('validar') === 'matricula' && !PATRON_MATRICULA.test(valor.toUpperCase())) {
      return 'Escribe la matrícula con 4 cifras y 3 consonantes, por ejemplo 1234 BCD.';
    }
    /* Las fechas de un input date llegan como "2026-12-10": se comparan bien como texto.
       Miramos el atributo del HTML y no campo.type: un navegador sin calendario
       convierte el campo en uno de texto (type pasa a ser "text"), y entonces la
       fecha se escribe a mano y hay que comprobar también su formato. */
    if ($campo.attr('type') === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || isNaN(new Date(valor).getTime())) {
        return 'Escribe la fecha como año-mes-día, por ejemplo 2026-12-12.';
      }
      if ($campo.attr('min') && valor < $campo.attr('min')) {
        return 'Elige una fecha a partir del ' + NoctuaDatos.formatearFecha($campo.attr('min')) + '.';
      }
      if ($campo.attr('max') && valor > $campo.attr('max')) {
        return 'Elige una fecha hasta el ' + NoctuaDatos.formatearFecha($campo.attr('max')) + ' como máximo.';
      }
    }
    return validarExtra ? validarExtra($campo) : '';
  }

  /* Muestra u oculta el error de un campo.
     - La clase campo--error pinta el borde.
     - aria-invalid y aria-describedby hacen que el lector de pantalla diga
       que el campo es incorrecto y lea el mensaje al llegar a él. */
  function pintar($campo, mensaje) {
    const idError = $campo.attr('id') + '-error';
    let $error = $('#' + idError);
    if (!$error.length) {
      $error = $('<p>', { class: 'campo-error', id: idError });
      // En las casillas, el mensaje va después de su texto; en el resto, después del campo
      const $despuesDe = $campo.closest('.form-check');
      $error.insertAfter($despuesDe.length ? $despuesDe : $campo);
    }

    $campo.toggleClass('campo--error', mensaje !== '').attr('aria-invalid', mensaje !== '');
    $error.text(mensaje).prop('hidden', mensaje === '');

    // aria-describedby puede tener ya otros ids (p. ej. una ayuda): añadimos o quitamos solo el nuestro
    const descritoPor = ($campo.attr('aria-describedby') || '').split(' ').filter(function (id) {
      return id && id !== idError;
    });
    if (mensaje) {
      descritoPor.push(idError);
    }
    if (descritoPor.length) {
      $campo.attr('aria-describedby', descritoPor.join(' '));
    } else {
      $campo.removeAttr('aria-describedby');
    }
    return mensaje === '';
  }

  // Valida un campo y pinta el resultado. Devuelve true si es correcto.
  function validar($campo, opciones) {
    return pintar($campo, comprobar($campo, opciones.validarExtra));
  }

  function preparar($formulario, opciones) {
    opciones = opciones || {};
    // .prop() y no .attr(): novalidate es un atributo booleano (attr pondría novalidate="true", que no es válido)
    $formulario.prop('noValidate', true);
    const $campos = $formulario.find('input, select, textarea').not('[type="hidden"], [type="submit"], button');
    const $aviso = $formulario.find('.formulario__aviso');

    /* Al salir de un campo (focusout) se valida, pero solo si el usuario
       ha escrito algo o ya ha intentado enviar: no queremos llenar de
       errores un formulario que acaba de empezar a rellenar. */
    $campos.on('focusout', function () {
      const $campo = $(this);
      if ($formulario.data('intentado') || $.trim($campo.val()) !== '') {
        validar($campo, opciones);
      }
    });

    // Mientras corrige un campo con error, el error desaparece en cuanto el dato es válido
    $campos.on('input change', function () {
      const $campo = $(this);
      if ($campo.hasClass('campo--error')) {
        validar($campo, opciones);
      }
    });

    $formulario.on('submit', function (evento) {
      evento.preventDefault(); // no hay servidor: el formulario no se envía a ninguna parte
      $formulario.data('intentado', true);

      let errores = 0;
      $campos.each(function () {
        if (!validar($(this), opciones)) {
          errores++;
        }
      });

      if (errores) {
        // Resumen arriba (role="alert": se lee en voz alta) y foco en el primer campo con error
        $aviso.text(errores === 1 ? 'Revisa el campo marcado.' : 'Revisa los ' + errores + ' campos marcados.').prop('hidden', false);
        $campos.filter('.campo--error').first().trigger('focus');
        return;
      }

      $aviso.prop('hidden', true);
      // serializeArray() da [{ name, value }, …]: lo convertimos en un objeto { name: value }
      const datos = {};
      $.each($formulario.serializeArray(), function (i, par) {
        datos[par.name] = $.trim(par.value);
      });
      if (opciones.alEnviar) {
        opciones.alEnviar(datos);
      }
    });
  }

  return {
    preparar: preparar,
    // Para volver a comprobar un campo desde fuera (p. ej. la devolución al cambiar la recogida)
    validar: function ($campo, opciones) { return validar($campo, opciones || {}); }
  };
})();
