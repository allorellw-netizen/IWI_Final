# Noctua Automóviles

Web de un concesionario boutique (ficticio) de deportivos y coches de lujo en Madrid.
Ejercicio final de **Ingeniería Web I** · Grado en Computación e Inteligencia Artificial · UAX.

**Web publicada:** https://allorellw-netizen.github.io/IWI_Final/

## Tecnologías

- HTML5 semántico y CSS3
- [Bootstrap 5.3.9](https://getbootstrap.com/) para la rejilla y los componentes base
- [jQuery 3.7.1](https://jquery.com/) para la interactividad y la carga de datos con `$.getJSON`
- Datos de coches y noticias en archivos JSON (`data/`)

## Estructura

```
index.html        Página de inicio (y el resto de páginas .html)
css/              Estilos propios
js/               JavaScript propio
data/             Datos JSON y su copia .js para abrir la web sin servidor
img/              Imágenes, logo y favicon
fonts/            Tipografías en local
vendor/           Bootstrap y jQuery en local
docs/             Notas para la documentación y páginas internas de prueba
tools/            Script que genera las copias .js de los datos (Node.js)
```

## Abrir en local

Basta con abrir `index.html` con doble clic. En `LEEME.txt` se explica por qué
los datos tienen una copia en `.js` además del `.json`.

---
Proyecto académico. El concesionario es ficticio; las marcas y modelos pertenecen a sus fabricantes.
