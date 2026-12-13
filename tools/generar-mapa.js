/* ==========================================================================
   Genera los dos mapas de la página de Contacto (dibujos propios) a partir
   de los datos de OpenStreetMap (OSM): el del barrio, un SVG dentro de
   contacto.html, y el de Madrid entero, en data/mapa-madrid.json.

   Uso (desde la carpeta raíz de la web):
     node tools/generar-mapa.js              lee los datos guardados y genera los mapas
     node tools/generar-mapa.js --descargar  descarga otra vez los datos de OSM y genera

   Pasos:
     1. Datos. Se descargan de la Overpass API (y, si está saturada, de la API
        principal de OSM por recuadros) y se guardan, ya filtrados, en
        tools/datos-mapa/osm-barrio-salamanca.json. Así el mapa se puede
        regenerar sin internet y se puede explicar de dónde sale cada línea.
     2. Proyección. Las coordenadas (latitud y longitud, en grados) se pasan a
        metros sobre un plano: en una zona de 2 km, la curvatura de la Tierra
        no se nota. 1 unidad del SVG = 1 metro.
     3. Geometría. Se recortan las líneas al recuadro del mapa, se simplifican
        (Douglas-Peucker) y se redondean a metros enteros para que pese poco.
     4. Manzanas. OSM no tiene manzanas: son los huecos que dejan las calles.
        Se calculan recorriendo las caras del grafo de calles (ver calcularManzanas).
     5. Rutas a pie. Algoritmo de Dijkstra sobre las calles, desde la puerta de
        Noctua hasta cada boca de metro. Los minutos salen de la longitud (80 m
        por minuto).
     6. Se escribe el SVG dentro de contacto.html, entre los comentarios
        <!-- mapa:inicio --> y <!-- mapa:fin --> (así funciona con file://).
     7. Mapa de Madrid (apartado 10). Con los mismos pasos, pero para todo lo
        que queda dentro de la M-30, se escribe data/mapa-madrid.json (y su
        copia .js). js/mapa.js lo carga cuando el mapa se acerca a la pantalla
        y lo pone en lugar del dibujo del barrio: así se puede recorrer
        Madrid entero sin que la página de Contacto pese más al abrirla.
        El mapa del barrio se queda en contacto.html: se ve al instante y es
        el que se ve sin JavaScript.

   No usa ninguna dependencia: solo Node.js (fetch viene incluido desde Node 18).
   Datos: © colaboradores de OpenStreetMap, licencia ODbL 1.0
   (https://www.openstreetmap.org/copyright).
   ========================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');


/* 1. CONFIGURACIÓN ========================================================== */

const RAIZ = path.join(__dirname, '..');
const ARCHIVO_DATOS = path.join(__dirname, 'datos-mapa', 'osm-barrio-salamanca.json');
const PAGINA = path.join(RAIZ, 'contacto.html');
/* Los datos de Madrid ocupan unos 16 MB: se guardan comprimidos con gzip
   (2,7 MB; Node los lee con zlib, que viene incluido) */
const ARCHIVO_DATOS_MADRID = path.join(__dirname, 'datos-mapa', 'osm-madrid-m30.json.gz');
const SALIDA_MADRID = path.join(RAIZ, 'data', 'mapa-madrid');

/* Calle de Jorge Juan, 47. En OSM es el edificio (way) 298205548, con
   addr:street = "Calle de Jorge Juan" y addr:housenumber = "47". Está en la
   acera de los números impares, entre Castelló y Príncipe de Vergara.
   El script vuelve a buscarlo en los datos y avisa si no coincide. */
const CENTRO = { lat: 40.42372, lon: -3.68081 };
const DIRECCION = { calle: 'Calle de Jorge Juan', numero: '47' };

/* Zona del mapa, con Noctua en el centro: de Serrano (al oeste) a algo más
   allá de Príncipe de Vergara (al este), y de Juan Bravo (al norte) al
   Estanque Grande del Retiro (al sur). Unos 1,5 × 2,4 km. */
const ZONA_BARRIO = {
  norte: CENTRO.lat + 0.0108,
  sur: CENTRO.lat - 0.0108,
  oeste: CENTRO.lon - 0.0087,
  este: CENTRO.lon + 0.0087
};

/* Zona del mapa de Madrid: un rectángulo con todo lo que queda dentro de la
   M-30, de Puerta de Hierro (al noroeste) a la avenida de la Paz (al este) y
   del nudo Norte al nudo Sur. Unos 7,6 × 10,9 km. (La esquina noroeste
   exacta se ajusta en el apartado 3 para que los dos mapas encajen.) */
const LIMITES_MADRID = { norte: 40.480, sur: 40.382, oeste: -3.745, este: -3.655 };

// Zona con la que se está trabajando (la cambia usarZona, en el apartado 3)
let ZONA = ZONA_BARRIO;
// Se descarga un poco más (≈ 100 m) para que las calles del borde no se corten
const MARGEN_DESCARGA = 0.001;

// Calles grandes (más anchas). Los nombres son los de OSM.
const CALLES_GRANDES = [
  'Calle de Serrano',
  'Calle de Velázquez',
  'Calle del Príncipe de Vergara',
  'Calle de Goya',
  'Calle de Alcalá'
];
// Rótulos que se ven siempre (los demás, solo al acercarse)
const ROTULOS_PRINCIPALES = CALLES_GRANDES.concat(['Calle de Jorge Juan']);

// Estaciones con ruta dibujada hasta la puerta (las que cita la web)
const ESTACIONES_CON_RUTA = ['Velázquez', 'Príncipe de Vergara'];
// Estaciones más lejos que esto (andando) no se dibujan
const DISTANCIA_MAXIMA_METRO = 900;
const METROS_POR_MINUTO = 80;

/* Ancho de cada tipo de calle en el mapa (en metros, como el resto del
   dibujo). No es el ancho real: es el que hace el mapa más legible. */
const TIPOS_DE_CALLE = ['peatonal', 'normal', 'media', 'grande', 'autovia'];


/* 2. DESCARGA DE LOS DATOS =================================================== */

const AGENTE = 'generar-mapa.js (proyecto academico de Ingenieria Web I)';
const SERVIDORES_OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

// Recuadro que se descarga, redondeado a 5 decimales (≈ 1 m)
function recuadroDescarga() {
  const r = function (n) { return Math.round(n * 1e5) / 1e5; };
  return {
    sur: r(ZONA.sur - MARGEN_DESCARGA),
    oeste: r(ZONA.oeste - MARGEN_DESCARGA),
    norte: r(ZONA.norte + MARGEN_DESCARGA),
    este: r(ZONA.este + MARGEN_DESCARGA)
  };
}

/* Consulta de Overpass (lenguaje Overpass QL). Pide:
   - todas las vías con highway (calles, aceras, caminos del parque…);
   - parques, jardines y agua (vías y relaciones);
   - el edificio de Jorge Juan, 47;
   - estaciones y bocas de metro, y las zonas de parada (stop_area) que las agrupan;
   - las líneas de metro (route=subway), para saber qué líneas para en cada estación.
   "out body; >; out skel qt;" devuelve los elementos y después los nodos
   (puntos) de cada vía, con sus coordenadas. */
function consultaOverpass(r) {
  const caja = [r.sur, r.oeste, r.norte, r.este].map(function (n) { return n.toFixed(5); }).join(',');
  return '[out:json][timeout:180][bbox:' + caja + '];\n' +
    '(\n' +
    '  way[highway];\n' +
    '  way[leisure~"^(park|garden)$"];\n' +
    '  relation[leisure=park];\n' +
    '  way[natural=water];\n' +
    '  relation[natural=water];\n' +
    '  way["addr:street"="' + DIRECCION.calle + '"]["addr:housenumber"="' + DIRECCION.numero + '"];\n' +
    '  node[railway~"^(station|subway_entrance)$"];\n' +
    '  relation[public_transport=stop_area];\n' +
    ');\n' +
    'out body;\n>;\nout skel qt;\n' +
    'relation[route=subway];\n' +
    'out body;';
}

/* Consulta del mapa de Madrid. Es la misma idea, pero en una zona 22 veces
   más grande, así que solo pide lo que se dibuja:
   - las calles por las que pasan coches y las peatonales (no las aceras ni
     los pasos de cebra dibujados aparte, ni los carriles bici);
   - los caminos y escaleras (al guardar solo se quedan los de los parques);
   - parques, jardines, agua y el metro, como en el barrio;
   - los distritos (admin_level 9) y los barrios (10) de Madrid, solo con su
     nombre y su punto central ("out tags center"), para los rótulos. */
function consultaOverpassMadrid(r) {
  const caja = [r.sur, r.oeste, r.norte, r.este].map(function (n) { return n.toFixed(5); }).join(',');
  return '[out:json][timeout:600][bbox:' + caja + '];\n' +
    '(\n' +
    '  way[highway~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|' +
    'tertiary|tertiary_link|unclassified|residential|living_street|pedestrian)$"];\n' +
    '  way[highway~"^(footway|path|steps|track)$"][footway!~"^(sidewalk|crossing|traffic_island)$"];\n' +
    '  way[leisure~"^(park|garden)$"];\n' +
    '  relation[leisure=park];\n' +
    '  way[natural=water];\n' +
    '  relation[natural=water];\n' +
    '  node[railway~"^(station|subway_entrance)$"];\n' +
    '  relation[public_transport=stop_area];\n' +
    ');\n' +
    'out body;\n>;\nout skel qt;\n' +
    'relation[route=subway];\n' +
    'out body;\n' +
    'relation[boundary=administrative][admin_level~"^(9|10)$"];\n' +
    'out tags center;';
}

function esperar(ms) {
  return new Promise(function (resolver) { setTimeout(resolver, ms); });
}

async function pedirJson(url, opciones) {
  const respuesta = await fetch(url, Object.assign({
    headers: { 'User-Agent': AGENTE },
    signal: AbortSignal.timeout(600000) // la consulta de Madrid tarda bastante más
  }, opciones || {}));
  const texto = await respuesta.text();
  if (!respuesta.ok || texto.charAt(0) !== '{') {
    throw new Error('HTTP ' + respuesta.status + ': ' + texto.slice(0, 80).replace(/\s+/g, ' '));
  }
  return JSON.parse(texto);
}

// 1.º intento: Overpass, con varios servidores y esperas cada vez más largas
async function descargarDeOverpass(consulta) {
  const cuerpo = 'data=' + encodeURIComponent(consulta);
  for (let intento = 0; intento < 3; intento++) {
    for (const servidor of SERVIDORES_OVERPASS) {
      try {
        console.log('  Overpass: ' + servidor);
        const datos = await pedirJson(servidor, {
          method: 'POST',
          headers: { 'User-Agent': AGENTE, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: cuerpo
        });
        return { fuente: 'Overpass API (' + servidor + ')', elementos: datos.elements };
      } catch (error) {
        console.log('    no responde (' + error.message + ')');
      }
    }
    await esperar(10000 * Math.pow(2, intento));
  }
  return null;
}

/* Plan B: la API principal de OSM (/api/0.6/map.json) da TODO lo que hay en
   un recuadro (máximo 50 000 nodos por petición), así que se pide en 4 × 4
   recuadros y después se filtra igual que haría la consulta de Overpass.
   Las relaciones de parques y agua se piden enteras (/relation/id/full.json):
   el Retiro sale de la zona y hace falta su contorno completo. */
async function descargarDeLaApi(r) {
  const API = 'https://api.openstreetmap.org/api/0.6/';
  const elementos = [];
  const filas = 4;
  const columnas = 4;
  const alto = (r.norte - r.sur) / filas;
  const ancho = (r.este - r.oeste) / columnas;
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      const caja = [r.oeste + c * ancho, r.sur + f * alto, r.oeste + (c + 1) * ancho, r.sur + (f + 1) * alto]
        .map(function (n) { return n.toFixed(5); }).join(',');
      console.log('  API de OSM: recuadro ' + (f * columnas + c + 1) + ' de ' + filas * columnas);
      const datos = await pedirJson(API + 'map.json?bbox=' + caja);
      Array.prototype.push.apply(elementos, datos.elements);
      await esperar(1000); // sin prisas: es un servidor compartido
    }
  }
  const relacionesDeArea = elementos.filter(function (e) {
    return e.type === 'relation' && e.tags && e.tags.type === 'multipolygon' &&
      (e.tags.leisure === 'park' || e.tags.natural === 'water');
  });
  const pedidas = new Set();
  for (const relacion of relacionesDeArea) {
    if (pedidas.has(relacion.id)) {
      continue;
    }
    pedidas.add(relacion.id);
    console.log('  API de OSM: relación ' + relacion.id + ' completa');
    const datos = await pedirJson(API + 'relation/' + relacion.id + '/full.json');
    Array.prototype.push.apply(elementos, datos.elements);
    await esperar(1000);
  }
  return { fuente: 'API de OpenStreetMap (map.json en 16 recuadros y relation/full.json)', elementos: elementos };
}

// Etiquetas de OSM que usa el mapa: las demás se quitan para que el archivo pese menos
const ETIQUETAS_UTILES = ['highway', 'name', 'tunnel', 'layer', 'area', 'footway', 'leisure', 'natural',
  'water', 'access', 'garden:type', 'railway', 'station', 'public_transport', 'subway', 'route', 'ref',
  'type', 'addr:street', 'addr:housenumber', 'boundary', 'admin_level'];

function interesaVia(t) {
  if (!t) {
    return false;
  }
  if (t.highway) {
    // Las aceras y los pasos de cebra dibujados aparte no hacen falta: andamos por el eje de la calle
    return ['sidewalk', 'crossing', 'traffic_island'].indexOf(t.footway) === -1 &&
      ['cycleway', 'elevator', 'ladder', 'proposed', 'construction', 'platform', 'corridor', 'bus_stop'].indexOf(t.highway) === -1;
  }
  return t.leisure === 'park' || t.leisure === 'garden' || t.natural === 'water' ||
    (t['addr:street'] === DIRECCION.calle && t['addr:housenumber'] === DIRECCION.numero);
}

function interesaRelacion(t) {
  return !!t && ((t.type === 'multipolygon' && (t.leisure === 'park' || t.natural === 'water')) ||
    t.public_transport === 'stop_area' || t.route === 'subway' ||
    (t.boundary === 'administrative' && (t.admin_level === '9' || t.admin_level === '10')));
}

function esSenda(t) {
  return !!t && ['footway', 'path', 'steps', 'track'].indexOf(t.highway) !== -1;
}

/* Mapa de Madrid: de los caminos y escaleras solo se guardan los que están
   dentro de un parque (los demás no se dibujan: ver generar). Se mira en
   grados, sin proyectar: para saber si un punto está dentro da lo mismo.
   Los contornos de los parques se montan igual que en anillosDeRelacion. */
function quitarSendasFueraDeParques(vias, relaciones, todos) {
  const nodos = new Map();
  todos.forEach(function (e) {
    if (e.type === 'node') {
      nodos.set(e.id, { p: [e.lon, e.lat] });
    }
  });
  const viasPorId = new Map();
  vias.forEach(function (v) {
    viasPorId.set(v.id, { ids: v.nodes.filter(function (id) { return nodos.has(id); }) });
  });
  const esParque = function (t) { return t && (t.leisure === 'park' || t.leisure === 'garden'); };
  const contornos = [];
  vias.forEach(function (v) {
    if (esParque(v.tags) && v.nodes.length > 3 && v.nodes[0] === v.nodes[v.nodes.length - 1]) {
      contornos.push(v.nodes.filter(function (id) { return nodos.has(id); }).map(function (id) { return nodos.get(id).p; }));
    }
  });
  relaciones.forEach(function (r) {
    if (r.tags.type === 'multipolygon' && esParque(r.tags)) {
      Array.prototype.push.apply(contornos, anillosDeRelacion(r, viasPorId, nodos).exteriores);
    }
  });
  // Recuadro de cada contorno: así casi nunca hace falta la prueba completa
  const cajas = contornos.map(function (c) {
    const xs = c.map(function (p) { return p[0]; });
    const ys = c.map(function (p) { return p[1]; });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  });
  return vias.filter(function (v) {
    if (!esSenda(v.tags)) {
      return true;
    }
    const n = nodos.get(v.nodes[Math.floor(v.nodes.length / 2)]);
    return !!n && contornos.some(function (c, i) {
      const k = cajas[i];
      return n.p[0] >= k[0] && n.p[0] <= k[2] && n.p[1] >= k[1] && n.p[1] <= k[3] && dentroDe(n.p, c);
    });
  });
}

/* Quita duplicados, se queda solo con lo que usa el mapa y lo ordena.
   El resultado tiene el mismo formato JSON que dan Overpass y la API de OSM.
   soloSendasDeParques: para el mapa de Madrid (ver quitarSendasFueraDeParques). */
function filtrar(elementos, soloSendasDeParques) {
  const unicos = new Map();
  for (const e of elementos) {
    const clave = e.type + '/' + e.id;
    const previo = unicos.get(clave);
    if (!previo || (!previo.tags && e.tags) || (e.members && !previo.members) || (e.nodes && !previo.nodes)) {
      unicos.set(clave, e);
    }
  }
  const todos = Array.from(unicos.values());
  const relaciones = todos.filter(function (e) { return e.type === 'relation' && interesaRelacion(e.tags); });

  // Vías: las que interesan y las que forman el contorno de un parque o un lago
  const viasDeRelaciones = new Set();
  const nodosDeParadas = new Set();
  for (const r of relaciones) {
    for (const m of r.members || []) { // los distritos y barrios no traen miembros
      if (r.tags.type === 'multipolygon' && m.type === 'way') {
        viasDeRelaciones.add(m.ref);
      }
      if (r.tags.public_transport === 'stop_area' && m.type === 'node') {
        nodosDeParadas.add(m.ref);
      }
    }
  }
  let vias = todos.filter(function (e) {
    return e.type === 'way' && (interesaVia(e.tags) || viasDeRelaciones.has(e.id));
  });
  if (soloSendasDeParques) {
    vias = quitarSendasFueraDeParques(vias, relaciones, todos);
  }

  const nodosUsados = new Set();
  vias.forEach(function (v) { v.nodes.forEach(function (n) { nodosUsados.add(n); }); });
  const nodos = todos.filter(function (e) {
    return e.type === 'node' && (nodosUsados.has(e.id) || nodosDeParadas.has(e.id) ||
      (e.tags && (e.tags.railway === 'station' || e.tags.railway === 'subway_entrance')));
  });

  function limpiar(e) {
    const copia = { type: e.type, id: e.id };
    if (e.type === 'node') {
      copia.lat = e.lat;
      copia.lon = e.lon;
    }
    if (e.center) {
      copia.center = e.center; // distritos y barrios: solo su punto central
    }
    if (e.nodes) {
      copia.nodes = e.nodes;
    }
    if (e.members) {
      // De las líneas de metro solo interesan sus paradas (nodos)
      copia.members = e.members
        .filter(function (m) { return !(e.tags.route === 'subway' && m.type !== 'node'); })
        .map(function (m) { return { type: m.type, ref: m.ref, role: m.role }; });
    }
    if (e.tags) {
      const etiquetas = {};
      ETIQUETAS_UTILES.forEach(function (k) {
        if (e.tags[k] !== undefined) {
          etiquetas[k] = e.tags[k];
        }
      });
      if (Object.keys(etiquetas).length) {
        copia.tags = etiquetas;
      }
    }
    return copia;
  }
  const porId = function (a, b) { return a.id - b.id; };
  return nodos.sort(porId).map(limpiar)
    .concat(vias.sort(porId).map(limpiar))
    .concat(relaciones.sort(porId).map(limpiar));
}

/* Descarga los datos de la zona con la que se trabaja (ver usarZona).
   Para Madrid no hay plan B: la API principal de OSM necesitaría cientos de
   recuadros, y no es para eso. */
async function descargar() {
  const madrid = ZONA === ZONA_MADRID;
  const archivo = madrid ? ARCHIVO_DATOS_MADRID : ARCHIVO_DATOS;
  const r = recuadroDescarga();
  console.log('Descargando los datos de OpenStreetMap' + (madrid ? ' de Madrid (tarda un par de minutos)' : '') + '…');
  let resultado = await descargarDeOverpass(madrid ? consultaOverpassMadrid(r) : consultaOverpass(r));
  if (!resultado && !madrid) {
    resultado = await descargarDeLaApi(r);
  }
  if (!resultado) {
    throw new Error('Ningún servidor de Overpass ha respondido. Prueba más tarde.');
  }
  const elementos = filtrar(resultado.elementos, madrid);
  const cabecera = {
    copyright: 'Datos © colaboradores de OpenStreetMap, con licencia ODbL 1.0 (https://www.openstreetmap.org/copyright)',
    fuente: resultado.fuente,
    descargado: new Date().toISOString(),
    recuadro: r
  };
  /* Un elemento por línea: el archivo se puede leer y comparar con Git.
     Las demás claves van delante, y "elements" al final. */
  const texto = '{\n' +
    Object.keys(cabecera).map(function (k) { return '"' + k + '": ' + JSON.stringify(cabecera[k]) + ',\n'; }).join('') +
    '"elements": [\n' + elementos.map(function (e) { return JSON.stringify(e); }).join(',\n') + '\n]\n}\n';
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, madrid ? zlib.gzipSync(texto, { level: 9 }) : texto, madrid ? undefined : 'utf8');
  console.log('✔ ' + path.relative(RAIZ, archivo) + ' (' + elementos.length + ' elementos, ' +
    Math.round(fs.statSync(archivo).size / 1024) + ' KB). Fuente: ' + resultado.fuente);
}


/* 3. PROYECCIÓN: DE GRADOS A METROS ========================================== */

/* Proyección equirrectangular local: cuántos metros mide un grado de latitud
   y uno de longitud a la latitud del centro (fórmulas del elipsoide WGS 84).
   x crece hacia el este y y hacia el sur (como en el SVG), desde la esquina
   noroeste de la zona. */
const FI = CENTRO.lat * Math.PI / 180;
const METROS_GRADO_LAT = 111132.954 - 559.822 * Math.cos(2 * FI) + 1.175 * Math.cos(4 * FI);
const METROS_GRADO_LON = 111412.84 * Math.cos(FI) - 93.5 * Math.cos(3 * FI) + 0.118 * Math.cos(5 * FI);

/* Los dos mapas usan la misma proyección; solo cambia la esquina desde la
   que se mide. La esquina de Madrid se corre un poco para que esté a un
   número entero de metros de la del barrio: así un punto del barrio pasa al
   mapa de Madrid sumándole DESPLAZAMIENTO, sin errores de redondeo
   (js/mapa.js lo usa con Noctua, las estaciones y las rutas). */
const DESPLAZAMIENTO = [
  Math.round((ZONA_BARRIO.oeste - LIMITES_MADRID.oeste) * METROS_GRADO_LON),
  Math.round((LIMITES_MADRID.norte - ZONA_BARRIO.norte) * METROS_GRADO_LAT)
];
const ZONA_MADRID = {
  norte: ZONA_BARRIO.norte + DESPLAZAMIENTO[1] / METROS_GRADO_LAT,
  sur: LIMITES_MADRID.sur,
  oeste: ZONA_BARRIO.oeste - DESPLAZAMIENTO[0] / METROS_GRADO_LON,
  este: LIMITES_MADRID.este
};

// Tamaño de la zona y recuadros de recorte (el del dibujo, la zona y 30 m
// más, y el de las manzanas): los calcula usarZona
let ANCHO = 0;
let ALTO = 0;
let RECORTE = null;
let RECORTE_MANZANAS = null;

function usarZona(zona) {
  ZONA = zona;
  ANCHO = Math.round((ZONA.este - ZONA.oeste) * METROS_GRADO_LON);
  ALTO = Math.round((ZONA.norte - ZONA.sur) * METROS_GRADO_LAT);
  RECORTE = { x0: -30, y0: -30, x1: ANCHO + 30, y1: ALTO + 30 };
  RECORTE_MANZANAS = { x0: -60, y0: -60, x1: ANCHO + 60, y1: ALTO + 60 };
}
usarZona(ZONA_BARRIO);

function proyectar(lat, lon) {
  return [(lon - ZONA.oeste) * METROS_GRADO_LON, (ZONA.norte - lat) * METROS_GRADO_LAT];
}


/* 4. UTILIDADES DE GEOMETRÍA ================================================= */

function distancia(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function longitud(linea) {
  let total = 0;
  for (let i = 1; i < linea.length; i++) {
    total += distancia(linea[i - 1], linea[i]);
  }
  return total;
}

// El punto del segmento a-b más cercano a p (t va de 0, en a, a 1, en b)
function proyectarEnSegmento(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const largo2 = dx * dx + dy * dy;
  let t = largo2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / largo2 : 0;
  t = Math.max(0, Math.min(1, t));
  const punto = [a[0] + t * dx, a[1] + t * dy];
  return { punto: punto, t: t, d: distancia(p, punto) };
}

/* Simplificación de Douglas-Peucker: quita los puntos que se separan menos de
   "tolerancia" metros de la recta que une sus vecinos. Una calle recta con 40
   puntos se queda en 2. */
function simplificar(linea, tolerancia) {
  if (linea.length < 3) {
    return linea.slice();
  }
  const conservar = new Array(linea.length).fill(false);
  conservar[0] = conservar[linea.length - 1] = true;
  const pila = [[0, linea.length - 1]];
  while (pila.length) {
    const tramo = pila.pop();
    let maximo = 0;
    let indice = -1;
    for (let i = tramo[0] + 1; i < tramo[1]; i++) {
      const d = proyectarEnSegmento(linea[i], linea[tramo[0]], linea[tramo[1]]).d;
      if (d > maximo) {
        maximo = d;
        indice = i;
      }
    }
    if (maximo > tolerancia) {
      conservar[indice] = true;
      pila.push([tramo[0], indice], [indice, tramo[1]]);
    }
  }
  return linea.filter(function (p, i) { return conservar[i]; });
}

// Polígono cerrado: se simplifica como línea, con el primer punto repetido al final
function simplificarAnillo(anillo, tolerancia) {
  const cerrado = anillo.concat([anillo[0]]);
  const simple = simplificar(cerrado, tolerancia);
  simple.pop();
  return simple;
}

// Recorte de un segmento con el algoritmo de Liang-Barsky: devuelve [t0, t1] o null
function recortarSegmento(a, b, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const bordes = [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]];
  for (const borde of bordes) {
    const p = borde[0];
    const q = borde[1];
    if (p === 0) {
      if (q < 0) {
        return null;
      }
    } else {
      const t = q / p;
      if (p < 0) {
        if (t > t1) {
          return null;
        }
        t0 = Math.max(t0, t);
      } else {
        if (t < t0) {
          return null;
        }
        t1 = Math.min(t1, t);
      }
    }
  }
  return [t0, t1];
}

function interpolar(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Recorta una línea al recuadro: puede salir en varios trozos
function recortarLinea(linea, r) {
  const trozos = [];
  let actual = null;
  for (let i = 1; i < linea.length; i++) {
    const tramo = recortarSegmento(linea[i - 1], linea[i], r);
    if (!tramo) {
      actual = null;
      continue;
    }
    const inicio = interpolar(linea[i - 1], linea[i], tramo[0]);
    const fin = interpolar(linea[i - 1], linea[i], tramo[1]);
    if (!actual || tramo[0] > 0) {
      actual = [inicio];
      trozos.push(actual);
    }
    actual.push(fin);
    if (tramo[1] < 1) {
      actual = null;
    }
  }
  return trozos.filter(function (t) { return t.length > 1; });
}

// Recorte de un polígono con el algoritmo de Sutherland-Hodgman (lado a lado del recuadro)
function recortarPoligono(anillo, r) {
  const lados = [
    function (p) { return p[0] >= r.x0; }, function (p) { return p[0] <= r.x1; },
    function (p) { return p[1] >= r.y0; }, function (p) { return p[1] <= r.y1; }
  ];
  const cortes = [
    function (a, b) { return interpolar(a, b, (r.x0 - a[0]) / (b[0] - a[0])); },
    function (a, b) { return interpolar(a, b, (r.x1 - a[0]) / (b[0] - a[0])); },
    function (a, b) { return interpolar(a, b, (r.y0 - a[1]) / (b[1] - a[1])); },
    function (a, b) { return interpolar(a, b, (r.y1 - a[1]) / (b[1] - a[1])); }
  ];
  let salida = anillo;
  for (let l = 0; l < 4 && salida.length; l++) {
    const entrada = salida;
    salida = [];
    for (let i = 0; i < entrada.length; i++) {
      const actual = entrada[i];
      const anterior = entrada[(i + entrada.length - 1) % entrada.length];
      const dentro = lados[l](actual);
      if (dentro !== lados[l](anterior)) {
        salida.push(cortes[l](anterior, actual));
      }
      if (dentro) {
        salida.push(actual);
      }
    }
  }
  return salida;
}

// Área con signo (fórmula del lazo): positiva o negativa según el sentido de giro
function areaConSigno(anillo) {
  let suma = 0;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i];
    const b = anillo[(i + 1) % anillo.length];
    suma += a[0] * b[1] - b[0] * a[1];
  }
  return suma / 2;
}

// ¿Está el punto dentro del polígono? (se cuenta cuántas veces cruza un rayo horizontal)
function dentroDe(p, anillo) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const a = anillo[i];
    const b = anillo[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) {
      dentro = !dentro;
    }
  }
  return dentro;
}

function centroide(anillo) {
  let x = 0;
  let y = 0;
  let a = 0;
  for (let i = 0; i < anillo.length; i++) {
    const p = anillo[i];
    const q = anillo[(i + 1) % anillo.length];
    const f = p[0] * q[1] - q[0] * p[1];
    x += (p[0] + q[0]) * f;
    y += (p[1] + q[1]) * f;
    a += f;
  }
  return a ? [x / (3 * a), y / (3 * a)] : anillo[0];
}


/* 5. LECTURA DE LOS DATOS ==================================================== */

function leerDatos(archivo) {
  const bytes = fs.readFileSync(archivo);
  const datos = JSON.parse((archivo.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes).toString('utf8'));
  const nodos = new Map();
  const vias = new Map();
  const relaciones = new Map();
  for (const e of datos.elements) {
    if (e.type === 'node') {
      nodos.set(e.id, { id: e.id, lat: e.lat, lon: e.lon, tags: e.tags || {}, p: proyectar(e.lat, e.lon) });
    } else if (e.type === 'way') {
      vias.set(e.id, { id: e.id, nodes: e.nodes, tags: e.tags || {} });
    } else {
      relaciones.set(e.id, { id: e.id, members: e.members || [], tags: e.tags || {}, center: e.center });
    }
  }
  // Puntos (en metros) de una vía; se saltan los nodos que no estén en los datos
  vias.forEach(function (via) {
    via.puntos = via.nodes.map(function (id) { return nodos.get(id); }).filter(Boolean).map(function (n) { return n.p; });
    via.ids = via.nodes.filter(function (id) { return nodos.has(id); });
  });
  return { cabecera: datos, nodos: nodos, vias: vias, relaciones: relaciones };
}

/* Tipo de calle en el mapa (o null si no se dibuja).
   - Las que van por un túnel no se ven desde arriba.
   - Las plazas peatonales dibujadas como área (area=yes) no son líneas. */
function tipoDeCalle(t) {
  if (!t.highway || t.area === 'yes') {
    return null;
  }
  if (t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage') {
    return null;
  }
  const h = t.highway;
  // Autovías y sus accesos (la M-30 y las que salen de ella)
  if (h === 'motorway' || h === 'motorway_link') {
    return 'autovia';
  }
  const rodada = ['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified',
    'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'living_street'];
  /* Grandes: las del barrio de la lista y, en toda la ciudad, las vías
     principales de OSM (trunk y primary: la Castellana, Alcalá, O'Donnell…) */
  if ((CALLES_GRANDES.indexOf(t.name) !== -1 && rodada.indexOf(h) !== -1) || h === 'trunk' || h === 'primary') {
    return 'grande';
  }
  if (['secondary', 'trunk_link', 'primary_link', 'secondary_link'].indexOf(h) !== -1) {
    return 'media';
  }
  if (rodada.indexOf(h) !== -1) {
    return 'normal';
  }
  if (h === 'pedestrian') {
    return 'peatonal';
  }
  if (['footway', 'path', 'steps', 'track'].indexOf(h) !== -1) {
    return 'senda';
  }
  return null; // vías de servicio (garajes, aparcamientos), carriles bici…
}

/* Une las vías de una relación multipolígono en anillos cerrados: cada vía es
   un trozo del contorno y se van pegando por los extremos que comparten. */
function anillosDeRelacion(relacion, vias, nodos) {
  const resultado = { exteriores: [], interiores: [] };
  ['outer', 'inner'].forEach(function (rol) {
    const trozos = relacion.members
      .filter(function (m) { return m.type === 'way' && (m.role || 'outer') === rol && vias.has(m.ref); })
      .map(function (m) { return vias.get(m.ref).ids.slice(); });
    while (trozos.length) {
      let anillo = trozos.shift();
      let unido = true;
      while (anillo[0] !== anillo[anillo.length - 1] && unido) {
        unido = false;
        for (let i = 0; i < trozos.length; i++) {
          const t = trozos[i];
          const fin = anillo[anillo.length - 1];
          if (t[0] === fin) {
            anillo = anillo.concat(t.slice(1));
          } else if (t[t.length - 1] === fin) {
            anillo = anillo.concat(t.slice(0, -1).reverse());
          } else {
            continue;
          }
          trozos.splice(i, 1);
          unido = true;
          break;
        }
      }
      if (anillo.length > 3 && anillo[0] === anillo[anillo.length - 1]) {
        const puntos = anillo.slice(0, -1).map(function (id) { return nodos.get(id).p; });
        resultado[rol === 'outer' ? 'exteriores' : 'interiores'].push(puntos);
      }
    }
  });
  return resultado;
}

/* Áreas (parques o agua): vías cerradas y relaciones multipolígono.
   Los contornos exteriores se guardan en un sentido de giro y los huecos en
   el contrario: con fill-rule="nonzero", los huecos quedan vacíos y los
   parques que se solapan (un jardín dentro del Retiro) no se anulan. */
function recogerAreas(datos, esDeEsteTipo, areaMinima) {
  const areas = [];
  function anadir(exterior, interiores, etiquetas) {
    if (Math.abs(areaConSigno(exterior)) < areaMinima) {
      return;
    }
    areas.push({ exterior: exterior, interiores: interiores, tags: etiquetas });
  }
  datos.vias.forEach(function (via) {
    if (esDeEsteTipo(via.tags) && via.nodes.length > 3 && via.nodes[0] === via.nodes[via.nodes.length - 1] &&
      via.ids.length === via.nodes.length) {
      anadir(via.puntos.slice(0, -1), [], via.tags);
    }
  });
  datos.relaciones.forEach(function (relacion) {
    if (relacion.tags.type === 'multipolygon' && esDeEsteTipo(relacion.tags)) {
      const anillos = anillosDeRelacion(relacion, datos.vias, datos.nodos);
      anillos.exteriores.forEach(function (exterior) {
        const huecos = anillos.interiores.filter(function (h) { return dentroDe(h[0], exterior); });
        anadir(exterior, huecos, relacion.tags);
      });
    }
  });
  return areas;
}

// Recorta, simplifica y orienta las áreas para dibujarlas
function prepararAreas(areas, tolerancia) {
  const anillos = [];
  areas.forEach(function (area) {
    [area.exterior].concat(area.interiores).forEach(function (anillo, i) {
      let recortado = recortarPoligono(anillo, RECORTE);
      if (recortado.length < 3) {
        return;
      }
      recortado = simplificarAnillo(recortado, tolerancia);
      if (recortado.length < 3) {
        return;
      }
      const exterior = i === 0;
      if ((areaConSigno(recortado) > 0) !== exterior) {
        recortado.reverse();
      }
      anillos.push(recortado);
    });
  });
  return anillos;
}


/* 6. MANZANAS: LOS HUECOS ENTRE LAS CALLES ==================================== */

/* OSM no dibuja las manzanas, pero se pueden deducir: son las "caras" del
   grafo de calles (las regiones cerradas que dejan las calles entre sí).
   1. Cada tramo de calle es una arista entre dos puntos (vértices).
   2. Se recortan al recuadro y se añade su borde, para cerrar las manzanas
      que salen del mapa.
   3. Si dos tramos se cruzan sin compartir un punto, se parten en el cruce
      (si no, una manzana se "escaparía" por debajo de la otra calle).
   4. Se quitan los callejones sin salida (no cierran nada).
   5. Se recorren las caras: desde cada arista, en cada cruce se gira siempre
      hacia el mismo lado, hasta volver al principio. Cada vuelta es una
      manzana. La cara de "fuera" gira al revés y se descarta. */
function calcularManzanas(datos) {
  const vertices = new Map(); // id → [x, y]
  let contador = 0;
  function nuevoVertice(p) {
    const id = 'v' + (contador++);
    vertices.set(id, p);
    return id;
  }

  // 1 y 2. Tramos recortados y puntos donde las calles cruzan el borde
  const r = RECORTE_MANZANAS;
  const perimetro = function (p) {
    // Posición a lo largo del borde, en el sentido de las agujas del reloj desde la esquina noroeste
    const w = r.x1 - r.x0;
    const h = r.y1 - r.y0;
    if (Math.abs(p[1] - r.y0) < 1e-6) { return p[0] - r.x0; }
    if (Math.abs(p[0] - r.x1) < 1e-6) { return w + (p[1] - r.y0); }
    if (Math.abs(p[1] - r.y1) < 1e-6) { return w + h + (r.x1 - p[0]); }
    return 2 * w + h + (r.y1 - p[1]);
  };
  const enElBorde = [];
  let tramos = [];
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (!tipo || tipo === 'senda') {
      return;
    }
    for (let i = 1; i < via.ids.length; i++) {
      let a = String(via.ids[i - 1]);
      let b = String(via.ids[i]);
      const pa = datos.nodos.get(via.ids[i - 1]).p;
      const pb = datos.nodos.get(via.ids[i]).p;
      const t = recortarSegmento(pa, pb, r);
      if (!t) {
        continue;
      }
      if (t[0] > 0) {
        a = nuevoVertice(interpolar(pa, pb, t[0]));
        enElBorde.push(a);
      } else {
        vertices.set(a, pa);
      }
      if (t[1] < 1) {
        b = nuevoVertice(interpolar(pa, pb, t[1]));
        enElBorde.push(b);
      } else {
        vertices.set(b, pb);
      }
      if (a !== b) {
        tramos.push([a, b]);
      }
    }
  });
  const esquinas = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(nuevoVertice);
  const borde = enElBorde.concat(esquinas).sort(function (a, b) {
    return perimetro(vertices.get(a)) - perimetro(vertices.get(b));
  });
  for (let i = 0; i < borde.length; i++) {
    tramos.push([borde[i], borde[(i + 1) % borde.length]]);
  }

  // 3. Cruces sin punto en común. Para no comparar todos con todos, cada
  //    tramo se apunta en las celdas de una rejilla de 50 m que toca.
  const CELDA = 50;
  const rejilla = new Map();
  tramos.forEach(function (tramo, i) {
    const a = vertices.get(tramo[0]);
    const b = vertices.get(tramo[1]);
    for (let cx = Math.floor(Math.min(a[0], b[0]) / CELDA); cx <= Math.floor(Math.max(a[0], b[0]) / CELDA); cx++) {
      for (let cy = Math.floor(Math.min(a[1], b[1]) / CELDA); cy <= Math.floor(Math.max(a[1], b[1]) / CELDA); cy++) {
        const clave = cx + ',' + cy;
        if (!rejilla.has(clave)) {
          rejilla.set(clave, []);
        }
        rejilla.get(clave).push(i);
      }
    }
  });
  const cortes = tramos.map(function () { return []; });
  const vistos = new Set();
  rejilla.forEach(function (lista) {
    for (let m = 0; m < lista.length; m++) {
      for (let n = m + 1; n < lista.length; n++) {
        const i = Math.min(lista[m], lista[n]);
        const j = Math.max(lista[m], lista[n]);
        const clave = i + '-' + j;
        if (vistos.has(clave)) {
          continue;
        }
        vistos.add(clave);
        const s = tramos[i];
        const u = tramos[j];
        if (s[0] === u[0] || s[0] === u[1] || s[1] === u[0] || s[1] === u[1]) {
          continue;
        }
        const p = vertices.get(s[0]);
        const p2 = vertices.get(s[1]);
        const q = vertices.get(u[0]);
        const q2 = vertices.get(u[1]);
        const rx = p2[0] - p[0];
        const ry = p2[1] - p[1];
        const sx = q2[0] - q[0];
        const sy = q2[1] - q[1];
        const den = rx * sy - ry * sx;
        if (Math.abs(den) < 1e-9) {
          continue; // paralelos
        }
        const t = ((q[0] - p[0]) * sy - (q[1] - p[1]) * sx) / den;
        const w = ((q[0] - p[0]) * ry - (q[1] - p[1]) * rx) / den;
        if (t > 1e-6 && t < 1 - 1e-6 && w > 1e-6 && w < 1 - 1e-6) {
          const id = nuevoVertice(interpolar(p, p2, t));
          cortes[i].push([t, id]);
          cortes[j].push([w, id]);
        }
      }
    }
  });
  const aristas = new Map(); // id → Set de vecinos
  function unir(a, b) {
    if (a === b) {
      return;
    }
    if (!aristas.has(a)) { aristas.set(a, new Set()); }
    if (!aristas.has(b)) { aristas.set(b, new Set()); }
    aristas.get(a).add(b);
    aristas.get(b).add(a);
  }
  tramos.forEach(function (tramo, i) {
    const puntos = [tramo[0]].concat(cortes[i].sort(function (x, y) { return x[0] - y[0]; })
      .map(function (c) { return c[1]; })).concat([tramo[1]]);
    for (let k = 1; k < puntos.length; k++) {
      unir(puntos[k - 1], puntos[k]);
    }
  });

  // 4. Callejones sin salida: se quitan los vértices con un solo vecino, una y otra vez
  let quitados = true;
  while (quitados) {
    quitados = false;
    aristas.forEach(function (vecinos, id) {
      if (vecinos.size < 2) {
        vecinos.forEach(function (v) { aristas.get(v).delete(id); });
        aristas.delete(id);
        quitados = true;
      }
    });
  }

  // 5. Vecinos de cada vértice ordenados por ángulo, y recorrido de las caras
  const orden = new Map();
  aristas.forEach(function (vecinos, id) {
    const p = vertices.get(id);
    orden.set(id, Array.from(vecinos).sort(function (a, b) {
      const pa = vertices.get(a);
      const pb = vertices.get(b);
      return Math.atan2(pa[1] - p[1], pa[0] - p[0]) - Math.atan2(pb[1] - p[1], pb[0] - p[0]);
    }));
  });
  const recorridas = new Set();
  const caras = [];
  orden.forEach(function (vecinos, inicio) {
    vecinos.forEach(function (siguiente) {
      if (recorridas.has(inicio + '>' + siguiente)) {
        return;
      }
      const cara = [];
      let u = inicio;
      let v = siguiente;
      let pasos = 0;
      while (!recorridas.has(u + '>' + v) && pasos++ < 100000) {
        recorridas.add(u + '>' + v);
        cara.push(vertices.get(u));
        // En v, girar al vecino que va justo después de u en el orden por ángulo
        const lista = orden.get(v);
        const w = lista[(lista.indexOf(u) + 1) % lista.length];
        u = v;
        v = w;
      }
      caras.push(cara);
    });
  });

  // Las manzanas giran todas en el mismo sentido; las caras exteriores, al revés
  const signos = caras.map(function (c) { return Math.sign(areaConSigno(c)); });
  const positivas = signos.filter(function (s) { return s > 0; }).length;
  const signoManzana = positivas > caras.length / 2 ? 1 : -1;
  return caras.filter(function (cara, i) {
    // Menos de 150 m²: medianas e isletas, que tapan las propias calles
    return signos[i] === signoManzana && Math.abs(areaConSigno(cara)) >= 150;
  }).map(function (cara) {
    const recortada = recortarPoligono(cara, RECORTE);
    return recortada.length > 2 ? simplificarAnillo(recortada, 0.8) : [];
  }).filter(function (cara) { return cara.length > 2; });
}


/* 7. RUTAS A PIE (DIJKSTRA) =================================================== */

// Cola de prioridad (montículo binario): saca siempre el vértice más cercano
function crearCola() {
  const montones = [];
  return {
    vacia: function () { return montones.length === 0; },
    meter: function (id, d) {
      montones.push([d, id]);
      let i = montones.length - 1;
      while (i > 0) {
        const padre = (i - 1) >> 1;
        if (montones[padre][0] <= montones[i][0]) { break; }
        [montones[padre], montones[i]] = [montones[i], montones[padre]];
        i = padre;
      }
    },
    sacar: function () {
      const primero = montones[0];
      const ultimo = montones.pop();
      if (montones.length) {
        montones[0] = ultimo;
        let i = 0;
        for (;;) {
          const a = 2 * i + 1;
          const b = a + 1;
          let menor = i;
          if (a < montones.length && montones[a][0] < montones[menor][0]) { menor = a; }
          if (b < montones.length && montones[b][0] < montones[menor][0]) { menor = b; }
          if (menor === i) { break; }
          [montones[menor], montones[i]] = [montones[i], montones[menor]];
          i = menor;
        }
      }
      return primero;
    }
  };
}

/* Grafo para andar: todas las calles y caminos (no los túneles). Se anda por
   el eje de la calle: para calcular la distancia, el error es de pocos metros. */
function grafoPeatonal(datos) {
  const vecinos = new Map();
  const segmentos = [];
  datos.vias.forEach(function (via) {
    if (!tipoDeCalle(via.tags)) {
      return;
    }
    for (let i = 1; i < via.ids.length; i++) {
      const a = via.ids[i - 1];
      const b = via.ids[i];
      const d = distancia(datos.nodos.get(a).p, datos.nodos.get(b).p);
      if (!vecinos.has(a)) { vecinos.set(a, []); }
      if (!vecinos.has(b)) { vecinos.set(b, []); }
      vecinos.get(a).push([b, d]);
      vecinos.get(b).push([a, d]);
      segmentos.push({ a: a, b: b, via: via });
    }
  });
  return { vecinos: vecinos, segmentos: segmentos };
}

/* El punto de la red de calles más cercano a p. Se puede limitar a una calle
   (nombreCalle) o a los tramos a los que se llega desde la puerta (alcanzables):
   la boca de Príncipe de Vergara está sobre la escalera que baja al vestíbulo,
   y esa escalera solo enlaza con pasillos subterráneos, que no se usan. */
function engancharALaRed(p, grafo, datos, nombreCalle, alcanzables) {
  let mejor = null;
  grafo.segmentos.forEach(function (s) {
    if (nombreCalle && s.via.tags.name !== nombreCalle) {
      return;
    }
    if (alcanzables && !(alcanzables.has(s.a) && alcanzables.has(s.b))) {
      return;
    }
    const pr = proyectarEnSegmento(p, datos.nodos.get(s.a).p, datos.nodos.get(s.b).p);
    if (!mejor || pr.d < mejor.d) {
      mejor = { d: pr.d, punto: pr.punto, a: s.a, b: s.b };
    }
  });
  return mejor;
}

// Distancias desde la puerta a todos los vértices, y de dónde viene cada uno
function dijkstra(grafo, datos, inicio) {
  const dist = new Map();
  const previo = new Map();
  const cola = crearCola();
  [inicio.a, inicio.b].forEach(function (id) {
    const d = distancia(inicio.punto, datos.nodos.get(id).p);
    if (!dist.has(id) || d < dist.get(id)) {
      dist.set(id, d);
      previo.set(id, null);
      cola.meter(id, d);
    }
  });
  while (!cola.vacia()) {
    const [d, id] = cola.sacar();
    if (d > dist.get(id)) {
      continue;
    }
    (grafo.vecinos.get(id) || []).forEach(function (arista) {
      const nd = d + arista[1];
      if (!dist.has(arista[0]) || nd < dist.get(arista[0])) {
        dist.set(arista[0], nd);
        previo.set(arista[0], id);
        cola.meter(arista[0], nd);
      }
    });
  }
  return { dist: dist, previo: previo };
}

/* Camino desde un punto (una boca de metro) hasta la puerta: se engancha a la
   red, se elige el extremo del tramo con menor distancia total y se sigue
   "previo" hasta la puerta. */
function caminoHastaLaPuerta(desde, grafo, datos, arbol, puerta) {
  const enganche = engancharALaRed(desde, grafo, datos, null, arbol.dist);
  let mejor = null;
  [enganche.a, enganche.b].forEach(function (id) {
    if (!arbol.dist.has(id)) {
      return;
    }
    const total = enganche.d + distancia(enganche.punto, datos.nodos.get(id).p) + arbol.dist.get(id);
    if (!mejor || total < mejor.total) {
      mejor = { total: total, id: id };
    }
  });
  if (!mejor) {
    return null;
  }
  const linea = [desde, enganche.punto];
  let id = mejor.id;
  while (id !== null && id !== undefined) {
    linea.push(datos.nodos.get(id).p);
    id = arbol.previo.get(id);
  }
  linea.push(puerta.enCalle, puerta.punto);
  return { linea: linea, metros: longitud(linea) };
}


/* 8. RÓTULOS DE LAS CALLES ==================================================== */

// "Calle del Príncipe de Vergara" → "PRÍNCIPE DE VERGARA" (las tildes se mantienen en mayúscula)
function nombreCorto(nombre) {
  return nombre
    .replace(/^Calle (de (la |las |los )?|del )?/, '')
    .replace(/'/g, '’')
    .toLocaleUpperCase('es');
}

/* Para cada calle con nombre, posibles sitios para el rótulo: el punto medio
   entre dos cruces seguidos (así el rótulo no cae encima de otra calle).
   Devuelve los candidatos de cada calle y su largo total. */
function candidatosDeRotulos(datos) {
  // Puntos que usan calles con distinto nombre (o los extremos): son cruces
  const usos = new Map();
  const callesConNombre = [];
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (!tipo || tipo === 'senda') {
      return;
    }
    via.ids.forEach(function (id) {
      if (!usos.has(id)) { usos.set(id, new Set()); }
      usos.get(id).add(via.tags.name || '?' + via.id);
    });
    if (via.tags.name && tipo !== 'peatonal') {
      callesConNombre.push(via);
    }
  });

  const candidatos = new Map(); // nombre → [{p, angulo, largo}]
  const largoTotal = new Map();
  callesConNombre.forEach(function (via) {
    const nombre = via.tags.name;
    if (!candidatos.has(nombre)) {
      candidatos.set(nombre, []);
      largoTotal.set(nombre, 0);
    }
    const cruces = via.ids.map(function (id, i) {
      return i === 0 || i === via.ids.length - 1 || usos.get(id).size > 1 ? i : -1;
    }).filter(function (i) { return i !== -1; });
    for (let k = 1; k < cruces.length; k++) {
      const tramo = via.puntos.slice(cruces[k - 1], cruces[k] + 1);
      const largo = longitud(tramo);
      largoTotal.set(nombre, largoTotal.get(nombre) + largo);
      const a = tramo[0];
      const b = tramo[tramo.length - 1];
      let angulo = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      // Que nunca se lea boca abajo: entre -90° y 90°
      if (angulo > 90) { angulo -= 180; }
      if (angulo <= -90) { angulo += 180; }
      // Punto medio del tramo, medido a lo largo de la calle
      let resto = largo / 2;
      let medio = a;
      for (let i = 1; i < tramo.length; i++) {
        const d = distancia(tramo[i - 1], tramo[i]);
        if (resto <= d) {
          medio = interpolar(tramo[i - 1], tramo[i], resto / d);
          break;
        }
        resto -= d;
      }
      candidatos.get(nombre).push({ p: medio, angulo: angulo, largo: largo });
    }
  });
  return { candidatos: candidatos, largoTotal: largoTotal };
}

/* Rótulos del barrio: se eligen primero las calles principales y los tramos
   más largos, sin repetir una calle a menos de 450 m ni poner dos rótulos a
   menos de 70 m. */
function calcularRotulos(datos, evitar) {
  const encontrados = candidatosDeRotulos(datos);
  const candidatos = encontrados.candidatos;
  const largoTotal = encontrados.largoTotal;
  const elegidos = [];
  const dentroDelMapa = function (p) {
    return p[0] > 40 && p[0] < ANCHO - 40 && p[1] > 30 && p[1] < ALTO - 30;
  };
  const nombres = Array.from(candidatos.keys())
    .filter(function (n) { return largoTotal.get(n) >= 250; })
    .sort(function (a, b) {
      const pa = ROTULOS_PRINCIPALES.indexOf(a) !== -1 ? 0 : 1;
      const pb = ROTULOS_PRINCIPALES.indexOf(b) !== -1 ? 0 : 1;
      return pa - pb || largoTotal.get(b) - largoTotal.get(a);
    });
  nombres.forEach(function (nombre) {
    const principal = ROTULOS_PRINCIPALES.indexOf(nombre) !== -1;
    const texto = nombreCorto(nombre);
    // Hueco que necesita el rótulo: unos 6,5 m por letra a la escala de partida
    const minimo = Math.max(60, texto.length * 6.5);
    const propios = [];
    candidatos.get(nombre)
      .filter(function (c) { return c.largo >= minimo && dentroDelMapa(c.p); })
      .sort(function (a, b) { return b.largo - a.largo; })
      .forEach(function (c) {
        const lejosDeLaMisma = propios.every(function (o) { return distancia(o.p, c.p) >= 450; });
        const lejosDeOtras = elegidos.every(function (o) { return distancia(o.p, c.p) >= 70; });
        const lejosDeBlips = evitar.every(function (p) { return distancia(p, c.p) >= 45; });
        if (lejosDeLaMisma && lejosDeOtras && lejosDeBlips) {
          const rotulo = { p: c.p, angulo: c.angulo, texto: texto, principal: principal };
          propios.push(rotulo);
          elegidos.push(rotulo);
        }
      });
  });
  return elegidos;
}


/* 9. ESCRITURA DEL SVG ======================================================== */

const redondear = Math.round;

/* Une números con el mínimo de espacios: un número negativo no necesita
   espacio delante, porque el signo ya lo separa ("10-4" es 10 y -4). */
function unirNumeros(numeros) {
  let texto = '';
  numeros.forEach(function (n, i) {
    texto += (i > 0 && n >= 0 ? ' ' : '') + n;
  });
  return texto;
}

/* Atributo d de un <path> con varias líneas. El primer punto de cada línea
   es absoluto (M) y los demás, relativos al anterior (l): "l6 33" ocupa
   menos que "L1240 600". Las coordenadas se redondean al metro antes de restar,
   así no se acumula error. */
function trazado(lineas, cerrar) {
  let d = '';
  lineas.forEach(function (linea) {
    const puntos = [];
    linea.forEach(function (p) {
      const q = [redondear(p[0]), redondear(p[1])];
      const ultimo = puntos[puntos.length - 1];
      if (!ultimo || ultimo[0] !== q[0] || ultimo[1] !== q[1]) {
        puntos.push(q);
      }
    });
    if (puntos.length < (cerrar ? 3 : 2)) {
      return;
    }
    const relativos = [];
    for (let i = 1; i < puntos.length; i++) {
      relativos.push(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
    }
    d += 'M' + unirNumeros(puntos[0]) + 'l' + unirNumeros(relativos) + (cerrar ? 'z' : '');
  });
  return d;
}

function escaparXml(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// "líneas 2 y 9" / "línea 4"
function textoLineas(lineas) {
  if (lineas.length === 1) {
    return 'línea ' + lineas[0];
  }
  return 'líneas ' + lineas.slice(0, -1).join(', ') + ' y ' + lineas[lineas.length - 1];
}

function textoMinutos(minutos) {
  return minutos === 1 ? '1 minuto' : minutos + ' minutos';
}

function generar() {
  usarZona(ZONA_BARRIO);
  const datos = leerDatos(ARCHIVO_DATOS);

  // Noctua: el edificio de Jorge Juan, 47
  const edificio = Array.from(datos.vias.values()).find(function (v) {
    return v.tags['addr:street'] === DIRECCION.calle && v.tags['addr:housenumber'] === DIRECCION.numero;
  });
  if (!edificio) {
    throw new Error('No está el edificio de ' + DIRECCION.calle + ', ' + DIRECCION.numero + ' en los datos.');
  }
  const noctua = centroide(edificio.puntos.slice(0, -1));
  const desvio = distancia(noctua, proyectar(CENTRO.lat, CENTRO.lon));
  if (desvio > 30) {
    console.warn('⚠ El edificio está a ' + Math.round(desvio) + ' m del centro previsto: revisa CENTRO.');
  }

  /* La puerta: el punto de la fachada más cercano a la calle de Jorge Juan.
     El grafo de calles se engancha en el punto de Jorge Juan de enfrente. */
  const grafo = grafoPeatonal(datos);
  const enJorgeJuan = engancharALaRed(noctua, grafo, datos, DIRECCION.calle);
  const fachada = edificio.puntos;
  let puerta = null;
  for (let i = 1; i < fachada.length; i++) {
    const pr = proyectarEnSegmento(enJorgeJuan.punto, fachada[i - 1], fachada[i]);
    if (!puerta || pr.d < puerta.d) {
      puerta = pr;
    }
  }
  const arbol = dijkstra(grafo, datos, enJorgeJuan);
  const datosPuerta = { punto: puerta.punto, enCalle: enJorgeJuan.punto };

  // Calles vecinas de Noctua en Jorge Juan (para la descripción del mapa)
  const crucesJorgeJuan = [];
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (!tipo || tipo === 'senda' || !via.tags.name || via.tags.name === DIRECCION.calle) {
      return;
    }
    datos.vias.forEach(function (otra) {
      if (otra.tags.name === DIRECCION.calle && tipoDeCalle(otra.tags)) {
        otra.ids.forEach(function (id) {
          if (via.ids.indexOf(id) !== -1) {
            crucesJorgeJuan.push({ nombre: via.tags.name, x: datos.nodos.get(id).p[0] });
          }
        });
      }
    });
  });
  const alOeste = crucesJorgeJuan.filter(function (c) { return c.x < puerta.punto[0]; })
    .sort(function (a, b) { return b.x - a.x; })[0];
  const alEste = crucesJorgeJuan.filter(function (c) { return c.x > puerta.punto[0]; })
    .sort(function (a, b) { return a.x - b.x; })[0];

  /* Estaciones de metro: posición de la estación (railway=station) y líneas
     de su zona de parada (stop_area): las líneas (route=subway) que pasan
     por alguna de sus paradas. La ruta sale de la boca más cercana andando. */
  const estaciones = [];
  datos.nodos.forEach(function (nodo) {
    if (nodo.tags.railway !== 'station' || nodo.tags.station !== 'subway') {
      return;
    }
    const p = nodo.p;
    if (p[0] < 30 || p[0] > ANCHO - 30 || p[1] < 30 || p[1] > ALTO - 30) {
      return;
    }
    const lineas = new Set();
    const bocas = [];
    datos.relaciones.forEach(function (zona) {
      if (zona.tags.public_transport !== 'stop_area' ||
        !zona.members.some(function (m) { return m.type === 'node' && m.ref === nodo.id; })) {
        return;
      }
      const miembros = new Set(zona.members.filter(function (m) { return m.type === 'node'; }).map(function (m) { return m.ref; }));
      miembros.forEach(function (id) {
        const n = datos.nodos.get(id);
        if (n && n.tags.railway === 'subway_entrance' && bocas.indexOf(n) === -1) {
          bocas.push(n);
        }
      });
      datos.relaciones.forEach(function (linea) {
        if (linea.tags.route === 'subway' && linea.tags.ref &&
          linea.members.some(function (m) { return m.type === 'node' && miembros.has(m.ref); })) {
          lineas.add(linea.tags.ref.replace(/^L/, ''));
        }
      });
    });
    if (!lineas.size) {
      return;
    }
    // La boca desde la que se llega antes (si no hay bocas en OSM, la estación)
    let mejor = null;
    (bocas.length ? bocas.map(function (b) { return b.p; }) : [p]).forEach(function (desde) {
      const camino = caminoHastaLaPuerta(desde, grafo, datos, arbol, datosPuerta);
      if (camino && (!mejor || camino.metros < mejor.metros)) {
        mejor = camino;
      }
    });
    if (!mejor || mejor.metros > DISTANCIA_MAXIMA_METRO) {
      return;
    }
    estaciones.push({
      id: nodo.tags.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      nombre: nodo.tags.name,
      p: p,
      lineas: Array.from(lineas).sort(function (a, b) { return a - b; }),
      metros: mejor.metros,
      minutos: Math.max(1, Math.round(mejor.metros / METROS_POR_MINUTO)),
      ruta: ESTACIONES_CON_RUTA.indexOf(nodo.tags.name) !== -1 ? simplificar(mejor.linea, 0.8) : null
    });
  });
  estaciones.sort(function (a, b) { return a.metros - b.metros; });
  ESTACIONES_CON_RUTA.forEach(function (nombre) {
    if (!estaciones.some(function (e) { return e.nombre === nombre && e.ruta; })) {
      throw new Error('No se ha podido calcular la ruta desde ' + nombre + '.');
    }
  });

  // Capas del dibujo
  const manzanas = calcularManzanas(datos);
  const parquesOriginales = recogerAreas(datos, function (t) {
    return (t.leisure === 'park' || t.leisure === 'garden') && t.access !== 'private' && t['garden:type'] !== 'private';
  }, 300);
  const parques = prepararAreas(parquesOriginales, 1);
  const agua = prepararAreas(recogerAreas(datos, function (t) { return t.natural === 'water'; }, 40), 0.8);

  const calles = {};
  TIPOS_DE_CALLE.forEach(function (tipo) { calles[tipo] = []; });
  const sendas = [];
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (!tipo || via.puntos.length < 2) {
      return;
    }
    const trozos = recortarLinea(via.puntos, RECORTE).map(function (t) { return simplificar(t, 0.8); });
    if (tipo === 'senda') {
      // Los caminos solo se dibujan dentro de los parques (fuera son pasos y pasajes)
      const medio = via.puntos[Math.floor(via.puntos.length / 2)];
      if (parquesOriginales.some(function (a) { return dentroDe(medio, a.exterior); })) {
        Array.prototype.push.apply(sendas, trozos);
      }
      return;
    }
    Array.prototype.push.apply(calles[tipo], trozos);
  });

  // Rótulos (lejos de los blips) y el del Retiro, dentro de la parte que se ve
  const rotulos = calcularRotulos(datos, [noctua].concat(estaciones.map(function (e) { return e.p; })));
  const retiro = parquesOriginales.filter(function (a) { return /Retiro/.test(a.tags.name || ''); })[0];
  if (retiro) {
    const visible = recortarPoligono(retiro.exterior, { x0: 0, y0: 0, x1: ANCHO, y1: ALTO });
    if (visible.length > 2) {
      const c = centroide(visible);
      rotulos.push({ p: c, angulo: 0, texto: 'PARQUE DEL RETIRO', principal: true, clase: 'rotulo--parque' });
    }
  }

  /* Vista sin JavaScript: 1000 × 520 m alrededor de Noctua. Con JavaScript,
     js/mapa.js cambia el viewBox por el tamaño real del mapa en píxeles y
     mueve el grupo .mapa__mundo con transform. */
  const vista = [redondear(noctua[0] - 500), redondear(noctua[1] - 260), 1000, 520];
  const conRuta = estaciones.filter(function (e) { return e.ruta; });
  /* La descripción se lee con el lector de pantalla: dice lo mismo que el
     dibujo. (nombreCorto pasa a mayúsculas; aquí se usa el nombre de OSM.) */
  const nombreSinCalle = function (n) { return n.replace(/^Calle (de (la |las |los )?|del )?/, '').replace(/'/g, '’'); };
  // "a, b y c"
  const enumerar = function (lista) {
    return lista.length > 1 ? lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1] : lista.join('');
  };
  const sinRuta = estaciones.filter(function (e) { return !e.ruta; });
  /* "Desde la boca de metro de Príncipe de Vergara (líneas 2 y 9) hay 3 minutos
     andando, unos 210 metros, y desde la de Velázquez (línea 4), 3 minutos, unos 270 metros."
     El inciso "unos 210 metros" obliga a poner coma antes de la y. */
  const desdeLasBocas = conRuta.map(function (e, i) {
    const metrosRedondos = Math.round(e.metros / 10) * 10;
    return i === 0
      ? 'Desde la boca de metro de ' + e.nombre + ' (' + textoLineas(e.lineas) + ') hay ' + textoMinutos(e.minutos) +
        ' andando, unos ' + metrosRedondos + ' metros'
      : 'desde la de ' + e.nombre + ' (' + textoLineas(e.lineas) + '), ' + textoMinutos(e.minutos) + ', unos ' +
        metrosRedondos + ' metros';
  });
  const descripcion = 'Mapa del barrio de Salamanca dibujado con datos de OpenStreetMap. Noctua Automóviles está en la calle de Jorge Juan, 47' +
    (alOeste && alEste ? ', entre ' + nombreSinCalle(alOeste.nombre) + ' y ' + nombreSinCalle(alEste.nombre) : '') + '. ' +
    desdeLasBocas.join(', y ') + '. El mapa marca el camino a pie desde ' + (conRuta.length === 2 ? 'las dos' : 'cada una') + '.' +
    (sinRuta.length ? ' Otras estaciones cercanas: ' + enumerar(sinRuta.map(function (e) {
      return e.nombre + ' (' + textoLineas(e.lineas) + ', a ' + textoMinutos(e.minutos) + ')';
    })) + '.' : '');

  const sangria = '            ';
  const lineas = [];
  const linea = function (texto) { lineas.push(sangria + texto); };
  linea('<svg class="mapa__svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + vista.join(' ') +
    '" preserveAspectRatio="xMidYMid slice" role="img" aria-labelledby="mapa-titulo mapa-descripcion" focusable="false"' +
    ' data-ancho="' + ANCHO + '" data-alto="' + ALTO + '">');
  linea('  <title id="mapa-titulo">Mapa del barrio con Noctua Automóviles y el metro</title>');
  linea('  <desc id="mapa-descripcion">' + escaparXml(descripcion) + '</desc>');
  linea('  <!-- Generado con node tools/generar-mapa.js a partir de los datos de OpenStreetMap (' +
    datos.cabecera.descargado.slice(0, 10) + '). No lo edites a mano. 1 unidad = 1 metro. -->');
  linea('  <g class="mapa__mundo">');
  linea('    <rect class="mapa__fondo" width="' + ANCHO + '" height="' + ALTO + '"/>');
  linea('    <path class="mapa__manzanas" d="' + trazado(manzanas, true) + '"/>');
  linea('    <path class="mapa__parques" d="' + trazado(parques, true) + '"/>');
  linea('    <path class="mapa__sendas" d="' + trazado(sendas) + '"/>');
  linea('    <path class="mapa__agua" d="' + trazado(agua, true) + '"/>');
  // Primero todos los bordes y después todas las calles: así los cruces quedan limpios.
  // Los tipos que no hay en el barrio (las autovías) no se escriben.
  const tiposConCalles = TIPOS_DE_CALLE.filter(function (tipo) { return trazado(calles[tipo]); });
  tiposConCalles.forEach(function (tipo) {
    linea('    <path class="mapa__borde mapa__borde--' + tipo + '" d="' + trazado(calles[tipo]) + '"/>');
  });
  tiposConCalles.forEach(function (tipo) {
    linea('    <path class="mapa__calle mapa__calle--' + tipo + '" d="' + trazado(calles[tipo]) + '"/>');
  });
  linea('    <g class="mapa__rutas">');
  conRuta.forEach(function (e) {
    const d = trazado([e.ruta]);
    linea('      <path class="mapa__ruta-borde" data-estacion="' + e.id + '" d="' + d + '"/>');
    linea('      <path class="mapa__ruta" data-estacion="' + e.id + '" d="' + d + '"/>');
  });
  linea('    </g>');
  linea('  </g>');
  linea('  <g class="mapa__rotulos">');
  rotulos.forEach(function (r) {
    const x = redondear(r.p[0]);
    const y = redondear(r.p[1]);
    const a = redondear(r.angulo);
    linea('    <text class="rotulo' + (r.principal ? ' rotulo--principal' : '') + (r.clase ? ' ' + r.clase : '') +
      '" transform="translate(' + x + ' ' + y + ')' + (a ? ' rotate(' + a + ')' : '') + '" data-x="' + x +
      '" data-y="' + y + '" data-angulo="' + a + '">' + escaparXml(r.texto) + '</text>');
  });
  linea('  </g>');
  /* Blips sin JavaScript (dibujo sencillo). Con JavaScript se ocultan y
     js/mapa.js crea en su lugar botones HTML con estos mismos datos. */
  linea('  <g class="mapa__blips-fijos">');
  linea('    <g class="blip-fijo blip-fijo--noctua" transform="translate(' + redondear(noctua[0]) + ' ' + redondear(noctua[1]) +
    ')" data-tipo="noctua" data-x="' + redondear(noctua[0]) + '" data-y="' + redondear(noctua[1]) + '">' +
    '<circle r="16"/><g transform="scale(.4) translate(-32 -33)"><path d="M4 9C15 21 24 24 32 31 40 24 49 21 60 9M29.5 50l2.5 5.5 2.5-5.5"/>' +
    '<circle cx="19" cy="38" r="10.5"/><circle cx="45" cy="38" r="10.5"/></g></g>');
  estaciones.forEach(function (e) {
    const x = redondear(e.p[0]);
    const y = redondear(e.p[1]);
    linea('    <g class="blip-fijo blip-fijo--metro" transform="translate(' + x + ' ' + y + ')" data-tipo="metro" data-x="' + x +
      '" data-y="' + y + '" data-id="' + e.id + '" data-nombre="' + escaparXml(e.nombre) + '" data-lineas="' + e.lineas.join(' ') +
      '" data-metros="' + Math.round(e.metros) + '" data-minutos="' + e.minutos + '"' + (e.ruta ? ' data-ruta="' + e.id + '"' : '') +
      '><circle r="9"/><text dy="3.5">M</text></g>');
  });
  linea('  </g>');
  linea('</svg>');
  // Se escribe en contacto.html, entre los dos comentarios, con los mismos
  // saltos de línea que ya tenga el archivo (Windows usa \r\n)
  const html = fs.readFileSync(PAGINA, 'utf8');
  const salto = html.indexOf('\r\n') !== -1 ? '\r\n' : '\n';
  const svg = lineas.join(salto);
  const patron = /(<!-- mapa:inicio -->)[\s\S]*?(\r?\n[ \t]*<!-- mapa:fin -->)/;
  if (!patron.test(html)) {
    throw new Error('No están los comentarios <!-- mapa:inicio --> y <!-- mapa:fin --> en contacto.html.');
  }
  fs.writeFileSync(PAGINA, html.replace(patron, function (todo, inicio, fin) { return inicio + salto + svg + fin; }), 'utf8');

  // Resumen en la consola
  const kb = (Buffer.byteLength(svg, 'utf8') / 1024).toFixed(1);
  console.log('✔ Mapa escrito en contacto.html: ' + kb + ' KB, ' + ANCHO + ' × ' + ALTO + ' m');
  console.log('  Noctua: (' + noctua.map(redondear).join(', ') + ') m; puerta en Jorge Juan' +
    (alOeste && alEste ? ', entre ' + alOeste.nombre + ' y ' + alEste.nombre : ''));
  console.log('  ' + manzanas.length + ' manzanas, ' + parques.length + ' contornos de parques, ' + agua.length +
    ' de agua, ' + rotulos.length + ' rótulos');
  estaciones.forEach(function (e) {
    console.log('  Metro ' + e.nombre + ' (' + textoLineas(e.lineas) + '): ' + Math.round(e.metros) + ' m, ' +
      textoMinutos(e.minutos) + (e.ruta ? ' (con ruta)' : ''));
  });
  // Lo que necesita el mapa de Madrid (apartado 10)
  return { noctua: noctua, estaciones: estaciones };
}


/* 10. MAPA DE MADRID (TODO LO QUE QUEDA DENTRO DE LA M-30) ====================

   Las mismas capas y los mismos estilos que el barrio, con tres diferencias:
   - No va dentro de contacto.html (la página pesaría medio mega más al
     abrirla): va en data/mapa-madrid.json, y en su copia .js para file://.
     Cada capa es una lista de trazados (el atributo d de un <path>) y
     js/mapa.js crea los <path> cuando lo carga.
   - El dibujo se parte en cuadros de 1 km: cada capa tiene un trazado por
     cuadro. El navegador no pinta los <path> que quedan fuera de la vista,
     así que al mover el mapa solo trabaja con lo que se ve.
   - Los rótulos llevan un tipo que dice desde qué zoom se ven: de lejos, los
     distritos; a media distancia, los barrios, los parques y las avenidas;
     de cerca, todas las calles (ver NIVELES_ROTULOS).
   Noctua, las estaciones cercanas y las rutas no están aquí: js/mapa.js
   coge las del barrio y les suma DESPLAZAMIENTO. */

const CELDA_MADRID = 1000; // lado de los cuadros, en metros
/* Simplificación (en metros): algo más que en el barrio, porque el mapa de
   Madrid se ve sobre todo de más lejos y así pesa bastante menos */
const TOLERANCIA_MADRID = 1.5;
// Los jardines de menos de 800 m² (los de las plazas, sobre todo) no se dibujan
const AREA_MINIMA_PARQUE_MADRID = 800;

/* Tipos de rótulo. desde y hasta: entre qué zooms se ven (en píxeles por
   metro; js/mapa.js usa los mismos). letra y alto: lo que ocupan en la
   pantalla, en píxeles (cada letra, con su espaciado, y el alto), según
   los estilos de .rotulo en css/estilos.css. Dos rótulos que se ven a la
   vez no pueden montarse con el zoom más pequeño con el que coinciden.
   (Los distritos se comprueban con 0,045: el mapa entero en un móvil de 360 px.) */
const NIVELES_ROTULOS = {
  d: { desde: 0, hasta: 0.3, letra: 12, alto: 18, comprobar: 0.045 }, // distritos
  b: { desde: 0.3, hasta: 0.9, letra: 9.5, alto: 15 },                // barrios
  p: { desde: 0.3, hasta: Infinity, letra: 9.5, alto: 15 },           // parques
  a: { desde: 0.5, hasta: Infinity, letra: 9.2, alto: 15 },           // avenidas
  c: { desde: 0.9, hasta: Infinity, letra: 8.4, alto: 14 },           // calles
  m: { desde: 0.3, hasta: Infinity, ancho: 22, alto: 22 },            // estaciones de metro (la «M»)
  n: { desde: 0.9, hasta: Infinity, letra: 6.6, alto: 14 }            // nombres de las estaciones
};
// Las estaciones son círculos de 18 px; su nombre empieza 14 px a la derecha
const SEPARACION_NOMBRE_ESTACION = 14;

// Un parque se rotula si tiene al menos 8 hectáreas
const AREA_PARQUE_CON_NOMBRE = 80000;

/* Caja de un rótulo con un zoom: centro, medio ancho y medio alto en metros,
   y su dirección. Los nombres de las estaciones empiezan a la derecha de la
   «M», así que su centro se corre hacia la derecha (menos metros cuanto
   más zoom). */
function cajaDeRotulo(r, zoom) {
  const nivel = NIVELES_ROTULOS[r.tipo];
  const anchoPx = nivel.ancho || r.texto.length * nivel.letra + 6;
  const centro = r.tipo === 'n'
    ? [r.p[0] + (SEPARACION_NOMBRE_ESTACION + anchoPx / 2) / zoom, r.p[1]]
    : r.p;
  const a = (r.angulo || 0) * Math.PI / 180;
  return { c: centro, w: anchoPx / 2 / zoom, h: nivel.alto / 2 / zoom, u: [Math.cos(a), Math.sin(a)] };
}

/* ¿Se tocan dos cajas giradas? Teorema del eje separador: si en alguno de
   los cuatro ejes (los dos lados de cada caja) sus sombras no se tocan,
   están separadas. */
function seMontan(A, B) {
  const ejes = [A.u, [-A.u[1], A.u[0]], B.u, [-B.u[1], B.u[0]]];
  const d = [B.c[0] - A.c[0], B.c[1] - A.c[1]];
  return ejes.every(function (e) {
    const sombra = function (K) {
      return K.w * Math.abs(K.u[0] * e[0] + K.u[1] * e[1]) + K.h * Math.abs(-K.u[1] * e[0] + K.u[0] * e[1]);
    };
    return Math.abs(d[0] * e[0] + d[1] * e[1]) <= sombra(A) + sombra(B);
  });
}

/* Coloca los rótulos de uno en uno, en orden de importancia: un candidato
   entra si no se monta con ninguno de los ya colocados que se ven a la vez
   que él. fijos: cosas que hay que dejar libres (los blips de Noctua y de
   las estaciones cercanas), con su tamaño en píxeles. */
function colocarRotulos(candidatos, fijos) {
  const colocados = [];
  const radio = function (r, zoom) {
    const k = cajaDeRotulo(r, zoom);
    return Math.hypot(k.w, k.h) + (r.tipo === 'n' ? (SEPARACION_NOMBRE_ESTACION + k.w * zoom) / zoom : 0);
  };
  return candidatos.filter(function (r) {
    const nivel = NIVELES_ROTULOS[r.tipo];
    const libre = colocados.every(function (o) {
      const otro = NIVELES_ROTULOS[o.tipo];
      if (nivel.desde >= otro.hasta || otro.desde >= nivel.hasta) {
        return true; // nunca se ven a la vez
      }
      const zoom = Math.max(nivel.comprobar || nivel.desde, otro.comprobar || otro.desde);
      if (distancia(r.p, o.p) > radio(r, zoom) + radio(o, zoom)) {
        return true; // lejos: ni hace falta mirar las cajas
      }
      return !seMontan(cajaDeRotulo(r, zoom), cajaDeRotulo(o, zoom));
    }) && fijos.every(function (f) {
      const zoom = Math.max(nivel.comprobar || nivel.desde, 0.3);
      const k = cajaDeRotulo(r, zoom);
      return !seMontan(k, { c: f.p, w: f.ancho / 2 / zoom, h: f.alto / 2 / zoom, u: [1, 0] });
    });
    if (libre) {
      colocados.push(r);
    }
    return libre;
  });
}

/* Áreas para el mapa de Madrid: como prepararAreas, pero cada contorno
   exterior va junto a sus huecos (si no, al partir el dibujo en cuadros, un
   hueco podría acabar en otro <path> y no se recortaría). */
function prepararAreasConHuecos(areas, tolerancia) {
  const grupos = [];
  areas.forEach(function (area) {
    const anillos = [];
    [area.exterior].concat(area.interiores).forEach(function (anillo, i) {
      let recortado = recortarPoligono(anillo, RECORTE);
      if (recortado.length < 3) {
        return;
      }
      recortado = simplificarAnillo(recortado, tolerancia);
      if (recortado.length < 3 || (i > 0 && !anillos.length)) {
        return;
      }
      if ((areaConSigno(recortado) > 0) !== (i === 0)) {
        recortado.reverse();
      }
      anillos.push(recortado);
    });
    if (anillos.length) {
      grupos.push(anillos);
    }
  });
  return grupos;
}

/* Une las líneas que se tocan por un extremo (en OSM, una calle viene en
   muchos trozos): menos trozos son menos letras en el trazado. Las
   coordenadas se redondean al metro antes, como hará trazado. */
function unirLineas(lineas) {
  const clave = function (p) { return Math.round(p[0]) + ',' + Math.round(p[1]); };
  const porExtremo = new Map();
  const vivas = lineas.map(function (l) { return l.slice(); });
  function apuntar(i) {
    [0, vivas[i].length - 1].forEach(function (k) {
      const c = clave(vivas[i][k]);
      if (!porExtremo.has(c)) {
        porExtremo.set(c, new Set());
      }
      porExtremo.get(c).add(i);
    });
  }
  function borrar(i) {
    [0, vivas[i].length - 1].forEach(function (k) {
      const lista = porExtremo.get(clave(vivas[i][k]));
      if (lista) {
        lista.delete(i);
      }
    });
  }
  vivas.forEach(function (l, i) { apuntar(i); });
  const usadas = new Set();
  vivas.forEach(function (l, i) {
    if (usadas.has(i)) {
      return;
    }
    let unida = true;
    while (unida) {
      unida = false;
      const actual = vivas[i];
      const fin = clave(actual[actual.length - 1]);
      const inicio = clave(actual[0]);
      const lista = Array.from(porExtremo.get(fin) || []).concat(Array.from(porExtremo.get(inicio) || []));
      for (const j of lista) {
        if (j === i || usadas.has(j)) {
          continue;
        }
        const otra = vivas[j];
        borrar(i);
        borrar(j);
        if (clave(otra[0]) === fin) {
          vivas[i] = actual.concat(otra.slice(1));
        } else if (clave(otra[otra.length - 1]) === fin) {
          vivas[i] = actual.concat(otra.slice(0, -1).reverse());
        } else if (clave(otra[otra.length - 1]) === inicio) {
          vivas[i] = otra.concat(actual.slice(1));
        } else {
          vivas[i] = otra.slice().reverse().concat(actual.slice(1));
        }
        usadas.add(j);
        apuntar(i);
        unida = true;
        break;
      }
    }
  });
  return vivas.filter(function (l, i) { return !usadas.has(i); });
}

/* Como trazado (apartado 9), pero cada trozo empieza con un salto relativo
   (m) desde donde acabó el anterior: "m12-40" ocupa menos que "M5230 7811".
   Tras cerrar un polígono (z), el punto actual vuelve a su primer punto. */
function trazadoCompacto(lineas, cerrar) {
  let d = '';
  let actual = null;
  lineas.forEach(function (linea) {
    const puntos = [];
    linea.forEach(function (p) {
      const q = [redondear(p[0]), redondear(p[1])];
      const ultimo = puntos[puntos.length - 1];
      if (!ultimo || ultimo[0] !== q[0] || ultimo[1] !== q[1]) {
        puntos.push(q);
      }
    });
    if (puntos.length < (cerrar ? 3 : 2)) {
      return;
    }
    const relativos = [];
    for (let i = 1; i < puntos.length; i++) {
      relativos.push(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
    }
    d += (actual ? 'm' + unirNumeros([puntos[0][0] - actual[0], puntos[0][1] - actual[1]]) : 'M' + unirNumeros(puntos[0])) +
      'l' + unirNumeros(relativos) + (cerrar ? 'z' : '');
    actual = cerrar ? puntos[0] : puntos[puntos.length - 1];
  });
  return d;
}

/* Reparte en cuadros de CELDA_MADRID metros y devuelve un trazado por cuadro.
   - Líneas: se cortan por los bordes de los cuadros. Los dos trozos acaban
     en el mismo punto y con el extremo redondeado, así que no se nota.
   - Polígonos (grupos de anillos): enteros, en el cuadro de su centro. */
function trazadosPorCuadros(elementos, sonPoligonos) {
  const cuadros = new Map();
  function meter(i, j, elemento) {
    const clave = j * 1000 + i; // fila y columna: se ordenan de norte a sur
    if (!cuadros.has(clave)) {
      cuadros.set(clave, []);
    }
    cuadros.get(clave).push(elemento);
  }
  elementos.forEach(function (elemento) {
    const puntos = sonPoligonos ? elemento[0] : elemento;
    const xs = puntos.map(function (p) { return p[0]; });
    const ys = puntos.map(function (p) { return p[1]; });
    const caja = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
    if (sonPoligonos) {
      meter(Math.floor((caja[0] + caja[2]) / 2 / CELDA_MADRID), Math.floor((caja[1] + caja[3]) / 2 / CELDA_MADRID), elemento);
      return;
    }
    for (let i = Math.floor(caja[0] / CELDA_MADRID); i <= Math.floor(caja[2] / CELDA_MADRID); i++) {
      for (let j = Math.floor(caja[1] / CELDA_MADRID); j <= Math.floor(caja[3] / CELDA_MADRID); j++) {
        const cuadro = { x0: i * CELDA_MADRID, y0: j * CELDA_MADRID, x1: (i + 1) * CELDA_MADRID, y1: (j + 1) * CELDA_MADRID };
        recortarLinea(elemento, cuadro).forEach(function (trozo) { meter(i, j, trozo); });
      }
    }
  });
  return Array.from(cuadros.keys()).sort(function (a, b) { return a - b; }).map(function (clave) {
    const lista = cuadros.get(clave);
    return sonPoligonos
      ? trazadoCompacto([].concat.apply([], lista), true)
      : trazadoCompacto(unirLineas(lista));
  }).filter(Boolean);
}

/* Estaciones de metro de toda la zona, con sus líneas (como en el barrio:
   las líneas de las paradas de su zona de parada). Varias estaciones con el
   mismo nombre (una por línea) se juntan en una. */
function estacionesDeMetro(datos) {
  const porNombre = new Map();
  datos.nodos.forEach(function (nodo) {
    if (nodo.tags.railway !== 'station' || nodo.tags.station !== 'subway' || !nodo.tags.name) {
      return;
    }
    const lineas = new Set();
    datos.relaciones.forEach(function (zona) {
      if (zona.tags.public_transport !== 'stop_area' ||
        !zona.members.some(function (m) { return m.type === 'node' && m.ref === nodo.id; })) {
        return;
      }
      const miembros = new Set(zona.members.filter(function (m) { return m.type === 'node'; }).map(function (m) { return m.ref; }));
      datos.relaciones.forEach(function (linea) {
        if (linea.tags.route === 'subway' && linea.tags.ref &&
          linea.members.some(function (m) { return m.type === 'node' && miembros.has(m.ref); })) {
          lineas.add(linea.tags.ref.replace(/^L/, ''));
        }
      });
    });
    const previa = porNombre.get(nodo.tags.name);
    if (previa) {
      lineas.forEach(function (l) { previa.lineas.add(l); });
      previa.puntos.push(nodo.p);
    } else {
      porNombre.set(nodo.tags.name, { nombre: nodo.tags.name, lineas: lineas, puntos: [nodo.p] });
    }
  });
  return Array.from(porNombre.values()).map(function (e) {
    // El punto: la media de las estaciones con ese nombre
    const p = [0, 1].map(function (k) {
      return e.puntos.reduce(function (s, q) { return s + q[k]; }, 0) / e.puntos.length;
    });
    return {
      nombre: e.nombre,
      rotulo: e.nombre.replace(/'/g, '’'), // O’Donnell, con el apóstrofo tipográfico (como en las calles)
      p: p,
      lineas: Array.from(e.lineas).sort(function (a, b) { return a - b; })
    };
  }).filter(function (e) {
    return e.lineas.length && e.p[0] > 40 && e.p[0] < ANCHO - 40 && e.p[1] > 40 && e.p[1] < ALTO - 40;
  });
}

/* Escribe data/mapa-madrid.json y su copia .js. Un dato por línea: el
   archivo se puede leer y comparar con Git. */
function escribirDatosMadrid(datos) {
  const partes = Object.keys(datos).map(function (clave) {
    const valor = datos[clave];
    if (Array.isArray(valor) && Array.isArray(valor[0])) {
      return '"' + clave + '": [\n' + valor.map(function (v) { return '  ' + JSON.stringify(v); }).join(',\n') + '\n]';
    }
    if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      return '"' + clave + '": {\n' + Object.keys(valor).map(function (k) {
        return '  "' + k + '": [\n' + valor[k].map(function (v) { return '    ' + JSON.stringify(v); }).join(',\n') + '\n  ]';
      }).join(',\n') + '\n}';
    }
    return '"' + clave + '": ' + JSON.stringify(valor);
  });
  const texto = '{\n' + partes.join(',\n') + '\n}\n';
  JSON.parse(texto); // que sea JSON válido
  fs.writeFileSync(SALIDA_MADRID + '.json', texto, 'utf8');
  /* La copia .js, como las de tools/generar-copias-js.js (ver js/datos.js),
     pero escrita aquí: con la sangría de JSON.stringify(datos, null, 2), cada
     número de los rótulos iría en su línea y pesaría el doble. */
  fs.writeFileSync(SALIDA_MADRID + '.js',
    '/* Archivo generado automáticamente a partir de mapa-madrid.json.\n' +
    '   No lo edites a mano: lo escribe node tools/generar-mapa.js */\n' +
    'window.NOCTUA_DATOS = window.NOCTUA_DATOS || {};\n' +
    'window.NOCTUA_DATOS[\'mapa-madrid\'] = ' + texto.trimEnd() + ';\n', 'utf8');
  return texto;
}

function generarMadrid(barrio) {
  usarZona(ZONA_MADRID);
  const datos = leerDatos(ARCHIVO_DATOS_MADRID);
  const mover = function (p) { return [p[0] + DESPLAZAMIENTO[0], p[1] + DESPLAZAMIENTO[1]]; };

  // Capas: las mismas reglas que en el barrio (apartado 9)
  const parquesOriginales = recogerAreas(datos, function (t) {
    return (t.leisure === 'park' || t.leisure === 'garden') && t.access !== 'private' && t['garden:type'] !== 'private';
  }, 300);
  const parques = prepararAreasConHuecos(parquesOriginales.filter(function (a) {
    return Math.abs(areaConSigno(a.exterior)) >= AREA_MINIMA_PARQUE_MADRID;
  }), TOLERANCIA_MADRID);
  const agua = prepararAreasConHuecos(recogerAreas(datos, function (t) { return t.natural === 'water'; }, 40), TOLERANCIA_MADRID);
  const cajasParques = parquesOriginales.map(function (a) {
    const xs = a.exterior.map(function (p) { return p[0]; });
    const ys = a.exterior.map(function (p) { return p[1]; });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  });
  const calles = {};
  TIPOS_DE_CALLE.forEach(function (tipo) { calles[tipo] = []; });
  const sendas = [];
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (!tipo || via.puntos.length < 2) {
      return;
    }
    const trozos = recortarLinea(via.puntos, RECORTE).map(function (t) { return simplificar(t, TOLERANCIA_MADRID); });
    if (tipo === 'senda') {
      const medio = via.puntos[Math.floor(via.puntos.length / 2)];
      const enUnParque = parquesOriginales.some(function (a, i) {
        const k = cajasParques[i];
        return medio[0] >= k[0] && medio[0] <= k[2] && medio[1] >= k[1] && medio[1] <= k[3] && dentroDe(medio, a.exterior);
      });
      if (enUnParque) {
        Array.prototype.push.apply(sendas, trozos);
      }
      return;
    }
    Array.prototype.push.apply(calles[tipo], trozos);
  });

  const capas = {
    parques: trazadosPorCuadros(parques, true),
    sendas: trazadosPorCuadros(sendas, false),
    agua: trazadosPorCuadros(agua, true)
  };
  TIPOS_DE_CALLE.forEach(function (tipo) {
    capas[tipo] = trazadosPorCuadros(calles[tipo], false);
  });

  /* Rótulos, de más a menos importantes (el orden decide quién se queda el
     sitio): distritos, estaciones, parques, barrios, avenidas y calles */
  const dentro = function (p, margen) {
    return p[0] > margen && p[0] < ANCHO - margen && p[1] > margen && p[1] < ALTO - margen;
  };
  const candidatos = [];
  const divisiones = Array.from(datos.relaciones.values()).filter(function (r) {
    return r.tags.boundary === 'administrative' && r.center && r.tags.name;
  });
  ['9', '10'].forEach(function (nivel) {
    divisiones.filter(function (r) { return r.tags.admin_level === nivel; }).forEach(function (r) {
      const p = proyectar(r.center.lat, r.center.lon);
      if (dentro(p, 300)) {
        candidatos.push({ p: p, angulo: 0, texto: r.tags.name.toLocaleUpperCase('es'), tipo: nivel === '9' ? 'd' : 'b' });
      }
    });
  });

  // Las estaciones del barrio ya son blips: no se repiten
  const blips = barrio.estaciones.map(function (e) { return e.nombre; });
  const estaciones = estacionesDeMetro(datos).filter(function (e) { return blips.indexOf(e.nombre) === -1; });
  estaciones.forEach(function (e) {
    candidatos.push({ p: e.p, angulo: 0, texto: 'M', tipo: 'm', estacion: e });
  });

  parquesOriginales.forEach(function (a) {
    if (!a.tags.name || Math.abs(areaConSigno(a.exterior)) < AREA_PARQUE_CON_NOMBRE) {
      return;
    }
    const visible = recortarPoligono(a.exterior, { x0: 0, y0: 0, x1: ANCHO, y1: ALTO });
    if (visible.length > 2) {
      const c = centroide(visible);
      if (dentro(c, 100)) {
        candidatos.push({ p: c, angulo: 0, texto: nombreCorto(a.tags.name), tipo: 'p', area: Math.abs(areaConSigno(visible)) });
      }
    }
  });
  // Los parques grandes primero
  const primeroDeParque = candidatos.findIndex(function (c) { return c.tipo === 'p'; });
  if (primeroDeParque !== -1) {
    const deParques = candidatos.splice(primeroDeParque).sort(function (a, b) { return b.area - a.area; });
    Array.prototype.push.apply(candidatos, deParques);
  }

  /* Calles: los mismos sitios que en el barrio (el punto medio entre dos
     cruces). Avenidas: las calles grandes y las autovías, en sus tramos más
     largos y sin repetir a menos de 1,2 km. Calles: todas, sin repetir a
     menos de 450 m, como en el barrio. */
  const tipoPorNombre = new Map();
  datos.vias.forEach(function (via) {
    const tipo = tipoDeCalle(via.tags);
    if (via.tags.name && tipo) {
      const previo = tipoPorNombre.get(via.tags.name);
      if (!previo || TIPOS_DE_CALLE.indexOf(tipo) > TIPOS_DE_CALLE.indexOf(previo)) {
        tipoPorNombre.set(via.tags.name, tipo);
      }
    }
  });
  const encontrados = candidatosDeRotulos(datos);
  // Los túneles, los ramales y las calzadas laterales de la M-30 tienen nombre
  // propio en OSM, pero en el mapa solo estorban: ya se lee «M-30» al lado
  const SIN_ROTULO = /^(Túnel|Bypass|Calzada lateral)\b/i;
  const nombres = Array.from(encontrados.candidatos.keys())
    .filter(function (n) { return encontrados.largoTotal.get(n) >= 250 && !SIN_ROTULO.test(n); })
    .sort(function (a, b) { return encontrados.largoTotal.get(b) - encontrados.largoTotal.get(a); });
  const esAvenida = function (n) { return ['grande', 'autovia'].indexOf(tipoPorNombre.get(n)) !== -1; };
  [['a', 1200, 120], ['c', 450, 0]].forEach(function (reglas) {
    nombres.forEach(function (nombre) {
      if (reglas[0] === 'a' && !esAvenida(nombre)) {
        return;
      }
      // La M-30 se llama «Calle 30» en OSM (su nombre oficial), pero todos la conocen por M-30
      const texto = nombre === 'Calle 30' ? 'M-30' : nombreCorto(nombre);
      const minimo = Math.max(60, reglas[2], texto.length * 6.5);
      const propios = [];
      encontrados.candidatos.get(nombre)
        .filter(function (c) { return c.largo >= minimo && dentro(c.p, 40); })
        .sort(function (a, b) { return b.largo - a.largo; })
        .forEach(function (c) {
          if (propios.every(function (o) { return distancia(o, c.p) >= reglas[1]; })) {
            propios.push(c.p);
            candidatos.push({ p: c.p, angulo: c.angulo, texto: texto, tipo: reglas[0] });
          }
        });
    });
  });

  /* Lo que hay que dejar libre: Noctua (44 px) y las estaciones del barrio
     (una píldora de unos 80 × 28 px que empieza 14 px a la izquierda del
     punto: su centro está unos 26 px a la derecha) */
  const fijos = [{ p: mover(barrio.noctua), ancho: 56, alto: 56 }].concat(barrio.estaciones.map(function (e) {
    return { p: [mover(e.p)[0] + 26 / 0.9, mover(e.p)[1]], ancho: 84, alto: 32 };
  }));
  const elegidos = colocarRotulos(candidatos, fijos);
  // El nombre de cada estación que tiene sitio (después de los demás: es lo menos importante)
  const nombresDeEstaciones = colocarRotulos(elegidos.concat(elegidos.filter(function (r) { return r.tipo === 'm'; })
    .map(function (r) { return { p: r.p, angulo: 0, texto: r.estacion.rotulo, tipo: 'n', estacion: r.estacion }; })), fijos)
    .filter(function (r) { return r.tipo === 'n'; });

  const redondo = function (n) { return Math.round(n); };
  const rotulos = elegidos.filter(function (r) { return r.tipo !== 'm'; }).map(function (r) {
    return [redondo(r.p[0]), redondo(r.p[1]), redondo(r.angulo), r.texto, r.tipo];
  });
  const conNombre = new Set(nombresDeEstaciones.map(function (r) { return r.estacion; }));
  const metro = elegidos.filter(function (r) { return r.tipo === 'm'; }).map(function (r) {
    return [redondo(r.p[0]), redondo(r.p[1]), conNombre.has(r.estacion) ? r.estacion.rotulo : '', r.estacion.lineas.join(' ')];
  });

  const texto = escribirDatosMadrid({
    copyright: 'Datos © colaboradores de OpenStreetMap, con licencia ODbL 1.0 (https://www.openstreetmap.org/copyright)',
    generado: 'node tools/generar-mapa.js con los datos de OpenStreetMap del ' + datos.cabecera.descargado.slice(0, 10) +
      '. No lo edites a mano. 1 unidad = 1 metro.',
    descripcion: 'Mapa de Madrid dentro de la M-30, dibujado con datos de OpenStreetMap y centrado en el barrio de Salamanca.',
    ancho: ANCHO,
    alto: ALTO,
    desplazamiento: DESPLAZAMIENTO,
    capas: capas,
    rotulos: rotulos,
    metro: metro
  });

  const kb = function (n) { return (n / 1024).toFixed(0) + ' KB'; };
  console.log('✔ Mapa de Madrid escrito en data/mapa-madrid.json: ' + kb(Buffer.byteLength(texto, 'utf8')) +
    ' (' + kb(zlib.gzipSync(texto).length) + ' comprimido), ' + ANCHO + ' × ' + ALTO + ' m');
  console.log('  ' + Object.keys(capas).map(function (k) {
    return k + ' ' + kb(capas[k].join('').length);
  }).join(', ') + ', rótulos ' + kb(JSON.stringify(rotulos).length));
  const cuenta = {};
  elegidos.concat(nombresDeEstaciones).forEach(function (r) { cuenta[r.tipo] = (cuenta[r.tipo] || 0) + 1; });
  console.log('  Rótulos: ' + Object.keys(cuenta).map(function (k) { return k + ' ' + cuenta[k]; }).join(', ') +
    '. Desplazamiento desde el barrio: ' + DESPLAZAMIENTO.join(', ') + ' m');
}


/* Primero el barrio y después Madrid (que usa a Noctua y las estaciones del
   barrio). Si falta el archivo de datos de uno de los dos, se descarga. */
async function principal() {
  const descargarOtraVez = process.argv.indexOf('--descargar') !== -1;
  usarZona(ZONA_BARRIO);
  if (descargarOtraVez || !fs.existsSync(ARCHIVO_DATOS)) {
    await descargar();
  }
  const barrio = generar();
  usarZona(ZONA_MADRID);
  if (descargarOtraVez || !fs.existsSync(ARCHIVO_DATOS_MADRID)) {
    await descargar();
  }
  generarMadrid(barrio);
}

principal().catch(function (error) {
  console.error('✖ ' + error.message);
  process.exit(1);
});
