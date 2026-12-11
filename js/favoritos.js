/* ==========================================================================
   Noctua Automóviles · Favoritos (localStorage + jQuery)
   --------------------------------------------------------------------------
   Pulsando el corazón de un coche, se guarda en una lista de favoritos que
   sigue ahí al recargar, al cambiar de página y al volver otro día.

   ¿Dónde se guarda? En el localStorage del navegador, con la clave
   "noctua-favoritos". El valor es un texto JSON con los identificadores de
   los coches, por ejemplo: ["porsche-911-gt3","mazda-rx-7"].
   - localStorage solo guarda textos: por eso JSON.stringify al guardar y
     JSON.parse al leer.
   - No es una cookie: no viaja al servidor con cada petición y no caduca.
     Se borra al quitar los favoritos o al limpiar los datos del navegador.
   - Solo guardamos identificadores, nunca datos personales.

   Si el navegador no deja usar localStorage (modo privado estricto, cookies
   bloqueadas o algún navegador con páginas abiertas con file://), acceder a
   él lanza un error. Lo capturamos con try/catch: los corazones no se
   muestran y el resto de la web funciona igual.

   Lo usan todas las páginas: el contador de la cabecera, el corazón de cada
   tarjeta (NoctuaDatos.crearTarjetaCoche), el de la ficha y el filtro
   "Solo favoritos" del catálogo. Cada vez que la lista cambia se lanza el
   evento "noctua:favoritos" en document, para que cada página reaccione.
   ========================================================================== */

const NoctuaFavoritos = (function () {
  'use strict';

  const CLAVE = 'noctua-favoritos';

  /* El corazón, en SVG. Se escribe una sola vez aquí y lo usan la cabecera,
     las tarjetas y la ficha. aria-hidden: el nombre lo da el botón o el
     enlace que lo contiene, no el dibujo. */
  const ICONO = '<svg class="corazon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M12 20.5S3 15 3 9.2C3 6.3 5.2 4.2 7.8 4.2c1.8 0 3.3 1 4.2 2.5.9-1.5 2.4-2.5 4.2-2.5 2.6 0 4.8 2.1 4.8 5 0 5.8-9 11.3-9 11.3z"/>' +
    '</svg>';

  /* ¿Se puede usar localStorage? Hay que probar a escribir: en algunos
     navegadores la propiedad existe, pero leerla o escribir en ella lanza
     un error (SecurityError). */
  const almacen = (function () {
    try {
      const prueba = CLAVE + '-prueba';
      window.localStorage.setItem(prueba, '1');
      window.localStorage.removeItem(prueba);
      return window.localStorage;
    } catch (error) {
      return null;
    }
  })();
  const disponible = almacen !== null;

  /* Identificadores de los coches que hay en coches.json. Es null hasta que
     se cargan los datos (ver limpiar); a partir de entonces, leer() ya
     descarta los que no existen. */
  let existentes = null;

  // Deja solo los ids de coches que existen (si aún no lo sabemos, todos)
  function soloExistentes(lista) {
    if (!existentes) {
      return lista;
    }
    return $.grep(lista, function (id) {
      return $.inArray(id, existentes) !== -1;
    });
  }

  /* Lee la lista guardada. Si el valor está roto (alguien lo cambió a mano
     o no es un array), empezamos con la lista vacía en vez de fallar.
     Se quitan también los repetidos y, si ya se conocen los coches, los
     que no existen. */
  function leer() {
    if (!disponible) {
      return [];
    }
    try {
      const guardado = JSON.parse(almacen.getItem(CLAVE));
      if (!Array.isArray(guardado)) {
        return [];
      }
      return soloExistentes(guardado.filter(function (id, posicion) {
        return typeof id === 'string' && guardado.indexOf(id) === posicion;
      }));
    } catch (error) {
      return [];
    }
  }

  // La lista en memoria: así no leemos localStorage cada vez que se pinta un corazón
  let favoritos = leer();

  /* Guarda la lista. Si queda vacía, borramos la clave: así no queda nada
     en el navegador cuando no hay favoritos. Si el navegador no deja
     escribir (por ejemplo, sin espacio), la lista sigue en memoria
     mientras dure la visita. */
  function guardar() {
    try {
      if (favoritos.length) {
        almacen.setItem(CLAVE, JSON.stringify(favoritos));
      } else {
        almacen.removeItem(CLAVE);
      }
    } catch (error) {
      // Sin espacio o bloqueado: no hacemos nada más
    }
  }

  function es(id) {
    return $.inArray(id, favoritos) !== -1;
  }

  function total() {
    return favoritos.length;
  }

  // "ningún coche", "1 coche", "3 coches"
  function textoCoches(numero) {
    if (numero === 0) {
      return 'ningún coche';
    }
    return numero === 1 ? '1 coche' : numero + ' coches';
  }

  /* Repite una animación de CSS: quitar y poner la clase no basta, porque el
     navegador no notaría el cambio. Leer offsetWidth en medio le obliga a
     aplicarlo (es el mismo truco que en el catálogo). */
  function latir($elemento, clase) {
    $elemento.removeClass(clase);
    void $elemento[0].offsetWidth;
    $elemento.addClass(clase);
  }


  /* BOTÓN CORAZÓN ----------------------------------------------------------
     Es un <button> con aria-pressed: el lector de pantalla lo anuncia como
     botón de alternar, "pulsado" o "no pulsado". El aria-label dice además
     qué pasará al pulsarlo: "Añadir el Porsche 911 GT3 a favoritos". */
  function pintarBoton($boton) {
    const activo = es($boton.data('id'));
    const nombre = $boton.data('nombre');
    $boton.attr({
      'aria-pressed': String(activo),
      'aria-label': activo ? 'Quitar el ' + nombre + ' de favoritos' : 'Añadir el ' + nombre + ' a favoritos'
    });
  }

  /* Crea el botón de un coche. Si localStorage no está disponible devuelve
     un objeto jQuery vacío: al añadirlo a la página no aparece nada.
     clase: una variante opcional (p. ej. la de la ficha, más grande). */
  function crearBoton(coche, clase) {
    if (!disponible) {
      return $();
    }
    const $boton = $('<button>', { type: 'button', class: 'boton-favorito' + (clase ? ' ' + clase : '') })
      .data({ id: coche.id, nombre: coche.marca + ' ' + coche.modelo })
      .html(ICONO);
    pintarBoton($boton);
    return $boton;
  }


  /* CONTADOR DE LA CABECERA ------------------------------------------------
     El enlace está escrito en el HTML de las 12 páginas; aquí se le añade el
     corazón y se escribe el número. En escritorio solo se ve el icono, así
     que el aria-label ("Favoritos: 3 coches") es el que da el nombre. */
  function pintarContador(conLatido) {
    const numero = total();
    $('.enlace-favoritos').each(function () {
      const $enlace = $(this);
      $enlace
        .attr('aria-label', 'Favoritos: ' + textoCoches(numero))
        .toggleClass('enlace-favoritos--lleno', numero > 0);
      const $numero = $enlace.find('.enlace-favoritos__numero')
        .text(numero)
        .prop('hidden', numero === 0);
      if (conLatido && numero > 0) {
        latir($numero, 'latido');
      }
    });
  }

  /* Avisa del cambio: repinta los corazones y el contador, y lanza el
     evento para que cada página haga lo suyo (p. ej. el catálogo filtra). */
  function avisar(conLatido) {
    $('.boton-favorito').each(function () {
      pintarBoton($(this));
    });
    pintarContador(conLatido);
    $(document).trigger('noctua:favoritos');
  }

  /* Vuelve a leer la lista guardada (la ha podido cambiar otra pestaña) y
     repinta solo si es distinta de la que tenemos en memoria. */
  function releer() {
    const nueva = leer();
    if (JSON.stringify(nueva) !== JSON.stringify(favoritos)) {
      favoritos = nueva;
      avisar(false);
    }
    // Si aún no se habían cargado los coches, la lista nueva no se ha podido limpiar
    if (!existentes && favoritos.length) {
      NoctuaDatos.coches().done(limpiar);
    }
  }

  // Añade el coche si no estaba y lo quita si estaba. Devuelve si queda en favoritos.
  function cambiar(id) {
    if (es(id)) {
      favoritos = $.grep(favoritos, function (otro) { return otro !== id; });
    } else {
      favoritos.push(id);
    }
    guardar();
    avisar(true);
    return es(id);
  }

  /* Quita los identificadores de coches que ya no están en coches.json
     (por ejemplo, un coche que se ha vendido y se ha borrado de los datos)
     y guarda la lista limpia en localStorage.
     Si no los quitáramos, el contador diría 3 y el catálogo enseñaría 2. */
  function limpiar(coches) {
    existentes = $.map(coches, function (coche) { return coche.id; });
    const validos = soloExistentes(favoritos);
    if (validos.length !== favoritos.length) {
      favoritos = validos;
      guardar();
      avisar(false);
    }
  }


  /* PREPARAR LA PÁGINA ------------------------------------------------------ */
  $(function () {
    if (!disponible) {
      /* Sin localStorage no hay favoritos: ocultamos el enlace de la
         cabecera (las tarjetas ya no crean el corazón, ver crearBoton). */
      $('.enlace-favoritos').prop('hidden', true);
      return;
    }

    $('.enlace-favoritos').prepend(ICONO);

    /* El número de la cabecera se pinta cuando ya se sabe qué coches
       existen: si hay guardado un id de un coche que se ha quitado, no
       llega a contarse. Si no hay favoritos, no hace falta esperar; si
       los datos no cargan (always), se pinta la lista tal como está. */
    if (favoritos.length) {
      NoctuaDatos.coches().done(limpiar).always(function () {
        pintarContador(false);
      });
    } else {
      pintarContador(false);
    }

    /* Un solo manejador para todos los corazones, también los que se crean
       después con los datos del JSON (delegación de eventos).
       El corazón de una tarjeta no está dentro del enlace de la tarjeta, así
       que pulsarlo no abre la ficha. */
    $(document).on('click', '.boton-favorito', function () {
      const $boton = $(this);
      if (cambiar($boton.data('id'))) {
        latir($boton, 'latido');
      }
    });

    /* Otras pestañas: cuando una pestaña cambia localStorage, el navegador
       lanza el evento "storage" en las DEMÁS pestañas de la misma web.
       key es null si se ha borrado todo (localStorage.clear()). */
    window.addEventListener('storage', function (evento) {
      if (evento.key === CLAVE || evento.key === null) {
        releer();
      }
    });

    /* Plan B: en Safari (WebKit), con la web abierta con doble clic (file://),
       una pestaña deja de recibir el evento "storage" en cuanto ha cambiado
       de página (lo vimos en las pruebas). Por eso, al volver a una pestaña,
       releemos la lista: lo que se cambió en otra aparece al mirarla. */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        releer();
      }
    });

    /* Al volver con el botón "Atrás", algunos navegadores enseñan la página
       tal como se dejó, sin volver a ejecutar el código (persisted = true).
       Releemos la lista por si se cambió en la otra página. */
    window.addEventListener('pageshow', function (evento) {
      if (evento.persisted) {
        releer();
      }
    });
  });

  return {
    disponible: disponible,
    es: es,
    total: total,
    cambiar: cambiar,
    crearBoton: crearBoton
  };
})();
