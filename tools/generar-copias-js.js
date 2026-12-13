/* ==========================================================================
   Genera las copias .js de los archivos JSON de data/
   Uso (desde la carpeta raíz de la web):   node tools/generar-copias-js.js

   Hay que ejecutarlo cada vez que se cambie un archivo .json, para que la
   web también funcione al abrirla con doble clic desde el ZIP (file://).
   Ver la explicación completa en js/datos.js.
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const carpetaDatos = path.join(__dirname, '..', 'data');

fs.readdirSync(carpetaDatos)
  .filter((archivo) => archivo.endsWith('.json'))
  // La copia del mapa de Madrid la escribe tools/generar-mapa.js (sin sangría: pesa mucho)
  .filter((archivo) => archivo !== 'mapa-madrid.json')
  .forEach((archivo) => {
    const nombre = path.basename(archivo, '.json'); // "coches", "noticias"
    const texto = fs.readFileSync(path.join(carpetaDatos, archivo), 'utf8');

    // JSON.parse comprueba que el JSON es válido: si no, se detiene con un error
    const datos = JSON.parse(texto);

    const copia =
      '/* Archivo generado automáticamente a partir de ' + archivo + '.\n' +
      '   No lo edites a mano: cambia el .json y ejecuta node tools/generar-copias-js.js */\n' +
      'window.NOCTUA_DATOS = window.NOCTUA_DATOS || {};\n' +
      'window.NOCTUA_DATOS.' + nombre + ' = ' + JSON.stringify(datos, null, 2) + ';\n';

    fs.writeFileSync(path.join(carpetaDatos, nombre + '.js'), copia, 'utf8');
    console.log('✔ data/' + nombre + '.js generado (' + datos.length + ' elementos)');
  });
