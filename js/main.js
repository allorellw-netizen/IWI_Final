/* ==========================================================================
   Noctua Automóviles · JavaScript principal (jQuery)
   Fase 0: solo comprueba que jQuery y Bootstrap se han cargado.
   ========================================================================== */

// $(function () { ... }) es el atajo de $(document).ready():
// el código se ejecuta cuando el HTML ya está listo para manipularse.
$(function () {
  // Si este código se ejecuta, jQuery está cargado
  const $lista = $('#comprobacion');
  $lista.append('<li>✔ jQuery ' + $.fn.jquery + ' cargado</li>');

  // Bootstrap 5 crea el objeto global "bootstrap" con sus componentes
  if (typeof bootstrap !== 'undefined') {
    $lista.append('<li>✔ Bootstrap cargado</li>');
  } else {
    $lista.append('<li>✘ Bootstrap NO se ha cargado: revisa la ruta</li>');
  }

  // Indica si la página se ha abierto desde el ZIP (file:) o desde un servidor (http/https)
  $lista.append('<li>Protocolo: ' + window.location.protocol + '</li>');
});
