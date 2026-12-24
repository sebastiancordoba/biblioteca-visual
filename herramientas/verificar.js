/* Las pruebas se ejecutan desde la raíz del repositorio, sea cual sea el directorio
   desde el que se invoquen: antes solo funcionaban con el cwd correcto. */
process.chdir(require('path').join(__dirname, '..'));
/* Verifica index.html sin navegador: ejecuta su JS con un DOM simulado y comprueba
   los invariantes que de verdad se rompen al añadir obras.
   Uso:  node herramientas/verificar.js        (desde la raíz Pinturas/)          */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(require('path').join(__dirname,'..','index.html'), 'utf8');
const js = html.split('<script>')[1].split('</script>')[0];

const { noop, ejecutar } = require('./dom_falso.js');
const { BOOKS, document, urlOriginal, openZoomForArtwork, abrirEnConjunto,
        navigateSequential, getAllViewsList, ejecutarEstado,
        renderBookGrid, consultaLibro, analizar, puntuar, docDeObra,
        autoresOrdenados, pintarAutores, verAutores, librosMontados } =
  ejecutar(html, '{BOOKS, urlOriginal, openZoomForArtwork, abrirEnConjunto,'
                + ' navigateSequential, getAllViewsList,'
                + ' ejecutarEstado: () => currentArtworkGroupIndex,'
                + ' renderBookGrid, consultaLibro, analizar, puntuar, docDeObra,'
                + ' autoresOrdenados, pintarAutores,'
                + ' verAutores: () => ({ orden: o => ordenAutores = o,'
                + '                      consulta: c => consultaAutores = c }),'
                + ' librosMontados}');

let fails = 0;
const check = (ok, msg) => { console.log((ok ? '  ok    ' : '  FALLA ') + msg); if (!ok) fails++; };

console.log('\n== Libros ==');
for (const [id, b] of Object.entries(BOOKS)) {
  check(b.details.length === b.groups.length,
    `${id}: ${b.details.length} fichas alineadas con ${b.groups.length} grupos de imagen`);
  /* Un libro tiene su sección escrita en el HTML o la página se la monta sola
     (montarLibro): lo segundo es lo normal para cualquier libro dado de alta después. */
  const escrito = html.includes(`id="nav-${id}"`) && html.includes(`id="${b.firstTab}"`);
  const montado = (librosMontados || []).includes(id);
  check(escrito || montado,
    `${id}: tiene sección (${escrito ? 'en el HTML' : montado ? 'montada por la página' : 'NINGUNA'})`);
}

/* Una imagen está disponible si está en disco o si tiene su original enlazado en Commons
   (enlaces.json): el sitio la sirve desde Commons y la copia local puede no estar. */
const ENL = JSON.parse(fs.readFileSync('herramientas/artefacto/datos/enlaces.json', 'utf8'));
const relDe = u => decodeURIComponent(u).replace(/^\.\//, '');
const hay = u => fs.existsSync(decodeURIComponent(u)) || relDe(u) in ENL;
console.log('\n== Toda imagen referenciada existe (en disco o en Commons) ==');
let imgs = 0, missing = 0;
for (const [id, b] of Object.entries(BOOKS))
  for (const g of b.groups) for (const v of g) {
    imgs++;
    if (!hay(v.src)) { console.log(`  FALTA  ${v.src}`); missing++; }
  }
for (const m of html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:jpe?g|png))"/g)) {
  imgs++;
  if (!hay(m[1])) { console.log(`  FALTA  ${m[1]}`); missing++; }
}
check(missing === 0, `${imgs} referencias de imagen comprobadas, ${missing} rotas`);

console.log('\n== Regla de calidad máxima: ninguna imagen por debajo de 1500 px ==');
const { execSync } = require('child_process');

/* Excepciones conocidas: se comprobó en Commons y NO existe mejor reproducción
   institucional. Sustituir en cuanto aparezca una, buscando en la web del museo.
   Ver la sección "Resolución alta no es lo mismo que buena reproducción" de CLAUDE.md. */
const EXCEPCIONES = {
  './Génesis/53_Jose_se_da_a_conocer_a_sus_hermanos.jpg':
    'en Commons solo hay 1015 px; el portal de la Auckland Art Gallery sirve 1600 px, pero el sitio solo enlaza a Commons',
  './Ilíada/04_Andromaca_Llorando_a_Hector_Jacques_Louis_David_Wikipedia_Master.jpg':
    'única reproducción del óleo del Louvre en Commons (WGA); la de 14,6 MP que había era el dibujo preparatorio de 1782, otra obra',
  './Génesis/03_Cain_y_Abel_Tiziano_1544.jpg':
    'única reproducción en Commons (WGA); el techo de la Salute está mal fotografiado',
  './Génesis/08_Sombra_y_Oscuridad_el_Diluvio_JMW_Turner_1843.jpg':
    'la mejor institucional es de 1198x1200; las de 24 MP son fotos de exposición con reflejos',
  './Génesis/11_Tras_el_Diluvio_George_Frederic_Watts_1891.jpg':
    'pendiente de buscar en la Watts Gallery',
  './Génesis/01b_La_Creacion_de_Adan_Manos_Miguel_Angel_1512.jpg':
    'recorte de detalle; puede rehacerse desde el techo de 10080x6720 ya presente',
  './Ilíada/26_Papiro_de_Oxirrinco_221_Escolios_de_la_Iliada_s_II.jpg':
    'única imagen de este papiro en Commons: su categoría tiene un solo archivo. Documento único, la alternativa era no tenerlo',
  './Lagrimas_de_Eros/94_Las_hijas_de_Lot_Master.jpg':
    'foto de la Neue Nationalgalerie: es el tamaño mayor que sirven los museos de Berlín, y no hay otra reproducción',
  './Lagrimas_de_Eros/96_Masacre.jpg':
    'dibujo de André Masson conservado en el Centre Pompidou',
  './Lagrimas_de_Eros/105_La_muneca.jpg':
    'escultura articulada de Hans Bellmer',
  './Lagrimas_de_Eros/109_El_angel_de_la_anatomia.jpg':
    'archivo oficial de Leonor Fini',
  './Lagrimas_de_Eros/110_La_habitacion_negra.jpg':
    'archivo oficial de Leonor Fini',
  './Lagrimas_de_Eros/116_Voltaje.jpg':
    'catálogo razonado oficial de Dorothea Tanning Foundation',
  './Lagrimas_de_Eros/122_Mi_tumba.jpg':
    'óleo de Clovis Trouille',
  './Génesis/93_El_sacrificio_de_Isaac_en_un_sello_sasanida.jpg': 'la del catálogo oficial, la mayor hallada',
  './Génesis/93b_El_sacrificio_de_Isaac_en_un_sello_sasanida.jpg': 'la del catálogo oficial, la mayor hallada',
  './Ilíada/58_Aquiles_arrastra_el_cuerpo_de_Hector.jpg': 'la del catálogo oficial, la mayor hallada',
  './Génesis/97_La_paloma_vuelve_al_arca_Salterio_de_san_Luis.jpg': 'la del catálogo oficial, la mayor hallada',
  './Gilgamesh/13_La_derrota_de_un_gigante_Humbaba.jpg': 'la del catálogo oficial, la mayor hallada',
  './Gilgamesh/14_El_heroe_con_el_toro_y_el_hombre_toro_con_el_leon.jpg': 'la del catálogo oficial, la mayor hallada',
  './Génesis/109_Agar_e_Ismael.jpg': 'la del catálogo oficial, la mayor hallada',
};
/* Las mismas excepciones, por el archivo de Commons: en los libros dados de alta con
   alta_obras.py el número del archivo local se asigna al darlos de alta y puede cambiar. */
const EXCEPCIONES_COMMONS = {
  'Lascaux 01.jpg': 'la única imagen del Pozo de Lascaux en Commons, y la lámina central del libro de Bataille',
  'Grotte des Trois-Frères--Montesquieu-Avantès--Ariège--petit sorcier à la flûte 01.png': 'calco de Breuil; segunda vista',
  'Dieric Bouts - Hell - WGA02967.jpg': 'la única reproducción plana; las demás son fotos de sala',
  'Giulio Romano - Jupiter Seducing Olympias - WGA09573.jpg': 'segunda vista, institucional, junto a la foto de 17 MP',
  'Rost Jan, Flora.jpg': 'la única imagen del tapiz en Commons (Fototeca Zeri)',
  'François Clouet - The Bath of Diana - WGA5069.jpg': 'la única reproducción institucional de la versión de Ruan',
  'Lady with a Red Lily, School of Fontainebleau, oil on panel, 16th Century, High Museum of Art.jpg': 'la única imagen en Commons',
  'Antoine Caron 004.jpg': 'la única imagen; el cuadro no tiene paradero conocido',
  'Strobel-bautista crop baptist.jpg': 'recorte de detalle; segunda vista',
  'Géricault -Léda et le Cygne, EBA956a;EBA956b;EBA956c;EBA956d.jpg': 'la única imagen de la hoja de apuntes de la ENSBA',
  'Cezanne - Die Orgie.jpg': 'la única imagen; el cuadro es de colección particular',
  'Moreau - Salomé, dite Salomé tatouée, Cat. 211.jpg': 'la reproducción fiel del museo (Joconde); segunda vista',
  'Supplice Fou-Tchou-Li.jpg': 'fotografía de 1905: documento, no hay otra reproducción',
  '97705 Hans Baldung Tod und Maedchen.jpg': 'la única imagen del dibujo de Berlín en Commons',
  'Helen on the Ramparts of Troy (Cat. 205) - Gustave Moreau.jpg': 'la mayor en Commons de este lienzo; la de la base Joconde tiene 512 px',
  'Moreau - Hélène sur les remparts de Troie, Cat. 58.jpg': 'la reproducción del museo (Joconde), la única; segunda vista',
  'Moreau - Hélène sur les remparts de Troie, Cat. 135.jpg': 'la reproducción del museo (Joconde), la única; segunda vista',
  'Jahn(1873)-Griechische Bilderchroniken-pl III-Verona tabula Iliaca.jpg': 'la mayor hallada en Commons; segunda vista',
  'Homilies of Gregory the Theologian gr. 510, f 362.jpg': 'la mayor hallada en Commons',
  'Biblia Sancti Petri Rodensis-V1-f6r.jpg': 'la mayor hallada en Commons',
  'The-Exodus-from-Egypt-Hileq-and-Bileq-Haggadah-artist-and-scribe-Abraham-ben-R-Moses.png': 'la mayor hallada en Commons',
  'Gustave Moreau Eve, 1881.jpg': 'la mayor hallada en Commons',
  'Expulsion of Adam and Eve (Alexandre Cabanel).jpg': 'la mayor hallada en Commons',
  'EMILE BERNARD ADAM ET EVE 1888 Musée d\'Orsay.jpg': 'la mayor hallada en Commons',
  'Paul Grandhomme - Hélène, 1893, OAO 192.jpg': 'la mayor hallada en Commons',
};
const nombreCommons = rel => ENL[rel] ? decodeURIComponent(ENL[rel].original.split('/').pop()).replace(/_/g, ' ') : null;
let small = 0;
for (const [id, b] of Object.entries(BOOKS))
  for (const g of b.groups) for (const v of g) {
    const f = decodeURIComponent(v.src);
    /* Sin copia local, las dimensiones del original en Commons, ya guardadas. */
    let w, h;
    if (fs.existsSync(f)) {
      const out = execSync(`sips -g pixelWidth -g pixelHeight ${JSON.stringify(f)} 2>/dev/null || true`).toString();
      w = +(out.match(/pixelWidth: (\d+)/) || [])[1];
      h = +(out.match(/pixelHeight: (\d+)/) || [])[1];
    } else if (ENL[relDe(f)]) { w = ENL[relDe(f)].w; h = ENL[relDe(f)].h; }
    else continue;
    if (!w || !h || Math.max(w, h) < 1500) {
      const exc = EXCEPCIONES[f] || EXCEPCIONES_COMMONS[nombreCommons(relDe(f))];
      if (exc) console.log(`  aviso  ${w}x${h} ${f.split('/').pop()} — ${exc}`);
      else { console.log(`  PEQUEÑA ${w}x${h} ${f}`); small++; }
    }
  }
check(small === 0, `sin imágenes pequeñas nuevas (${Object.keys(EXCEPCIONES).length} excepciones conocidas y documentadas)`);

console.log('\n== Portada ==');
{
  const lienzo = document.getElementById('bannerLienzo');
  const info = document.getElementById('bannerInfo');
  const banner = document.getElementById('banner');
  check(lienzo.children.length === 1, `el banner pintó una lámina al arrancar (${lienzo.children.length})`);
  const capas = (lienzo.children[0] || {}).children || [];
  check(capas.length === 2, `la lámina lleva fondo desenfocado y obra contenida (${capas.length} capas)`);
  const urls = capas.map(c => (/url\("(.+)"\)/.exec(c.style.backgroundImage || '') || [])[1]);
  check(urls.length > 0 && urls.every(u => u && hay(u)),
    `las capas apuntan a una imagen que existe: ${urls[0] ? urls[0].split('/').pop() : 'ninguna'}`);
  check(/banner-titulo/.test(info.innerHTML) && /banner-ver/.test(info.innerHTML),
    'la ficha del banner trae título y botón de detalle');
  check((banner.oyentes.click || []).length === 1, 'el banner entero es clicable');
  check(/obras<\/span>/.test(document.getElementById('inicioCifras').innerHTML),
    'las cifras de la portada se generaron');
  /* Las tarjetas de libro se quitaron de la portada (los libros están en la Biblioteca). */
  check(!/id="inicioLibros"/.test(html), 'la portada ya no lleva las tarjetas de libro');
  check(BOOKS.inicio.details.length ===
        Object.values(BOOKS).filter(b => b.esLibro).reduce((n, b) => n + b.details.length, 0),
    'la portada reúne todas las obras de todos los libros');
  check(BOOKS.inicio.details.every(d => d.libro && d.libroId),
    'cada obra de la portada sabe de qué libro viene');
}

console.log('\n== Botón Original del visor ==');
{
  /* Llamaba a resetZoom(): al 100% no hacía nada visible, y encima el nombre prometía
     abrir el archivo original. Ahora lo abre de verdad. */
  check(/<a class="zoom-ctrl-btn" id="btnOriginal"[^>]*target="_blank"/.test(html),
    'el control Original es un enlace real, no un resetZoom disfrazado');
  check(/onclick="resetZoom\(\)"[^>]*>AJUSTAR</.test(html),
    'el que reajusta el zoom se llama AJUSTAR, que es lo que hace');

  let malas = 0, comprobadas = 0;
  for (const id of Object.keys(BOOKS)) {
    if (!BOOKS[id].details.length) continue;
    for (let i = 0; i < BOOKS[id].details.length; i += 7) {
      openZoomForArtwork.call(null, i, 0);
      // openZoomForArtwork usa currentBook; se fija abriendo desde ese libro
      const u = urlOriginal();
      comprobadas++;
      if (!u || (!u.startsWith('http') && !hay(u))) malas++;
    }
    break;   // basta con un libro: la ruta de resolución es la misma para todos
  }
  check(malas === 0, `el original resuelve a un archivo real (${comprobadas} comprobadas, ${malas} rotas)`);
}

console.log('\n== Todas las obras, las más nuevas primero ==');
{
  const rej = document.getElementById('inicioTodas');
  const orden = [...(rej.innerHTML || '').matchAll(/data-i="(\d+)"/g)].map(m => +m[1]);
  const n = BOOKS.inicio.details.length;
  check(orden.length === n && new Set(orden).size === n, `la rejilla trae las ${n} obras, cada una una vez (${orden.length})`);
  const altas = orden.map(i => BOOKS.inicio.details[i].alta);
  check(altas.every(a => /^\d{4}-\d\d-\d\dT[\d:]+Z$/.test(a || '')), 'todas las obras tienen fecha de alta');
  check(altas.every((a, k) => !k || altas[k - 1] >= a), `van de la agregada más recientemente (${altas[0]}) a la más antigua (${altas[altas.length - 1]})`);
  check(/Agregadas recientemente/.test(html), 'el subtítulo dice el orden que tiene la rejilla');
  const conSede = BOOKS.inicio.details.filter(d => d.sede).length;
  /* Sin sede solo pueden quedar las que de verdad no la tienen: colección particular,
     paradero desconocido, un libro impreso. Un margen fijo («n - 5») se quedaba corto al
     crecer la colección y, peor, no distinguía una sede sin dar de alta de una que no existe. */
  const sinSedeRazon = /particular|paradero|no identificada|imprenta|desconocid|no verificad|ejemplar digitalizado/i;
  const sinSede = BOOKS.inicio.details.filter(d => !d.sede && !sinSedeRazon.test(d.meta));
  sinSede.forEach(d => console.log(`   sin sede: ${d.title} — ${d.meta}`));
  check(sinSede.length === 0, `${conSede} de ${n} obras con su sede canónica; las demás no la tienen (colección particular o paradero desconocido)`);
  const cif = (document.getElementById('inicioCifras').innerHTML.match(/<b>(\d+)<\/b><span>sedes/) || [])[1];
  const reales = new Set(BOOKS.inicio.details.map(d => d.sede).filter(Boolean)).size;
  /* Menos sedes que obras: si se contara una por número de inventario saldrían casi tantas como obras. */
  check(+cif === reales && reales < n * 0.8, `la portada cuenta ${cif} sedes, las reales, no una por número de inventario`);
}

console.log('\n== Flechas del banner ==');
{
  const lienzo = document.getElementById('bannerLienzo');
  const antes = document.getElementById('bannerAntes');
  const despues = document.getElementById('bannerDespues');
  const fondoDe = l => ((/url\("(.+)"\)/.exec(((l.children||[])[0]||{style:{}}).style.backgroundImage || '') || [])[1]);
  const actual = () => fondoDe(lienzo.children[lienzo.children.length - 1]);

  check((antes.oyentes.click || []).length === 1 && (despues.oyentes.click || []).length === 1,
    'las dos flechas tienen manejador');

  check(antes.hidden === true, 'en la primera obra no se enseña la flecha de atrás');

  const primera = actual();
  despues.oyentes.click[0]({ stopPropagation(){} });
  const segunda = actual();
  check(segunda && segunda !== primera, 'la flecha de después pasa a otra obra');

  check(antes.hidden === false, 'a partir de la segunda obra sí aparece');

  antes.oyentes.click[0]({ stopPropagation(){} });
  check(actual() === primera, 'la flecha de antes vuelve exactamente a la anterior');
  check(antes.hidden === true, 'al volver a la primera se esconde de nuevo');

  /* En la primera obra no hay nada detrás: la flecha no debe repintar ni sortear. */
  const cuantas = lienzo.children.length;
  antes.oyentes.click[0]({ stopPropagation(){} });
  check(lienzo.children.length === cuantas && actual() === primera,
    'en la primera obra la flecha de antes no hace nada');
}

console.log('\n== Flechas del teclado en el banner ==');
{
  const lienzo = document.getElementById('bannerLienzo');
  const fondoDe = l => ((/url\("(.+)"\)/.exec(((l.children||[])[0]||{style:{}}).style.backgroundImage || '') || [])[1]);
  const actual = () => fondoDe(lienzo.children[lienzo.children.length - 1]);
  const teclas = document.oyentes.keydown || [];
  const pulsar = k => teclas.forEach(f => f({ key:k, preventDefault(){}, metaKey:false, ctrlKey:false, altKey:false }));

  check(teclas.length > 0, 'hay un oyente de teclado');

  /* Con el visor de obra abierto, las flechas son suyas: navegan entre obras. */
  document.getElementById('inicio-gallery').classList.add('active');
  document.getElementById('zoomModal').classList.add('active');
  const conVisor = actual();
  pulsar('ArrowRight');
  check(actual() === conVisor, 'con el visor abierto las flechas no tocan el banner');

  document.getElementById('zoomModal').classList.remove('active');
  const primera = actual();
  pulsar('ArrowRight');
  const segunda = actual();
  check(segunda && segunda !== primera, 'la flecha derecha pasa a la obra siguiente');
  pulsar('ArrowLeft');
  check(actual() === primera, 'la flecha izquierda vuelve a la anterior');

  /* Fuera de la portada tampoco deben actuar. */
  document.getElementById('inicio-gallery').classList.remove('active');
  const fuera = actual();
  pulsar('ArrowRight');
  check(actual() === fuera, 'fuera de la portada las flechas no hacen nada');
  document.getElementById('inicio-gallery').classList.add('active');
}

console.log('\n== Cada autor tiene SUS obras ==');
{
  /* Los autores se enlazaban con sus obras por el título, y hay títulos repetidos: «El
     sacrificio de Isaac» es de Caravaggio y de Rembrandt, «Adán y Eva» de Cranach dos
     veces y de Durero. El primero que coincidía se llevaba la obra del otro. */
  const m = /const AUTORES = (\[[\s\S]*?\n    \]);/.exec(html);
  const A = m ? JSON.parse(m[1]) : [];
  check(A.every(a => a.obras.every(o => o.i != null)),
    'cada obra de un autor viene con su índice, no solo con el título');

  /* Comprobación exacta: el apellido del autor tiene que aparecer en el `artist` de la
     ficha, o al revés. Se declaran las grafías que difieren entre ficha y autor. */
  const ALIAS = { 'Exequias': 'Exekias', 'Aleksandr Ivánov': 'Ivanov',
                  'Agesandro, Polidoro y Atenodoro': 'Agesandro' };
  const malos = [];
  for (const a of A) {
    const clave = ALIAS[a.nombre] || a.nombre.split(' ').pop();
    for (const o of a.obras) {
      const d = (BOOKS[o.libro] || {details:[]}).details[o.i];
      if (!d) { malos.push(`${a.nombre}: índice ${o.i} inexistente en ${o.libro}`); continue; }
      if (!d.artist.includes(clave)) malos.push(`${a.nombre} → «${d.title}», que es de ${d.artist}`);
    }
  }
  if (malos.length) console.log('   ' + malos.join('\n   '));
  check(malos.length === 0, `ninguna obra colgada del autor equivocado (${A.length} autores)`);

  /* Los casos concretos que se reportaron. */
  const de = n => { const a = A.find(x => x.nombre === n);
    return a ? a.obras.map(o => BOOKS[o.libro].details[o.i]) : []; };
  const rembrandt = de('Rembrandt van Rijn');
  check(rembrandt.length > 0 && rembrandt.every(d => /Rembrandt/.test(d.artist)),
    `Rembrandt solo tiene Rembrandts (${rembrandt.length})`);
  const durero = de('Alberto Durero');
  check(durero.length > 0 && durero.every(d => /Durero/.test(d.artist)),
    `Durero solo tiene Dureros (${durero.map(d => d.title).join(', ')})`);
}

console.log('\n== Con una sola obra no hay flechas ==');
{
  const izq = document.getElementById('navIzq') || null;
  /* La lista de vistas es la que decide: si tiene una sola, no hay a dónde ir. */
  abrirEnConjunto('Autor de una sola obra', [{ libro: 'genesis', i: 2 }], 'genesis', 2);
  const solo = getAllViewsList().length;
  console.log(`   conjunto de una obra: ${solo} vista(s)`);
  check(solo >= 1, 'el conjunto de una sola obra sí se guarda');
  check(html.includes("navLeft.style.display = hayADonde ? 'flex' : 'none'"),
    'las flechas se esconden cuando no hay a dónde ir');

  /* Y con varias, siguen ahí. */
  abrirEnConjunto('Varias', [{ libro: 'genesis', i: 2 }, { libro: 'genesis', i: 5 }], 'genesis', 2);
  check(getAllViewsList().length > solo, 'con más de una obra el recorrido crece');
}

console.log('\n== Autores: orden y búsqueda ==');
{
  const A = verAutores();
  const nombres = () => autoresOrdenados().map(x => x.nombre);

  A.consulta(''); A.orden('nombre');
  const porNombre = nombres();
  check(porNombre.length > 0, `${porNombre.length} autores`);
  check(porNombre.join('|') === porNombre.slice().sort((a,b)=>a.localeCompare(b,'es')).join('|'),
    'por nombre salen en orden alfabético español');

  A.orden('cronologia');
  const crono = autoresOrdenados().map(x => x.nace ?? 9999);
  check(crono.every((v, i) => i === 0 || crono[i-1] <= v),
    `por cronología van de más antiguo a más moderno (${crono[0]} … ${crono[crono.length-1]})`);

  A.orden('obras');
  const cuantas = autoresOrdenados().map(x => x.obras.length);
  check(cuantas.every((v, i) => i === 0 || cuantas[i-1] >= v),
    `por número de obras van de más a menos (${cuantas[0]} … ${cuantas[cuantas.length-1]})`);

  A.orden('nombre');
  const acota = (q, msg) => { A.consulta(q); const n = nombres();
    console.log(`   «${q}» → ${n.length}: ${n.slice(0,3).join(', ')}`);
    check(n.length > 0 && n.length < porNombre.length, msg + ` (${n.length})`); return n; };

  acota('rembrandt', 'busca por nombre de autor');
  acota('veneciano', 'busca dentro del oficio y la biografía');
  acota('sede:louvre', 'busca por la sede de sus obras');
  acota('libro:iliada', 'busca por el libro en el que tienen obra');
  acota('año:<1500', 'acota por año de nacimiento');
  const bab = acota('babel', 'busca por el título de sus obras');
  check(bab.some(n => /Bruegel/.test(n)), 'y «babel» da con Bruegel, que la pintó');

  A.consulta('qwertyuiop');
  check(nombres().length === 0, 'una consulta sin resultados no devuelve nadie');
  A.consulta('');
  check(nombres().length === porNombre.length, 'vaciar la búsqueda los devuelve todos');
}

console.log('\n== Las flechas del visor respetan el conjunto ==');
{
  /* Al abrir una obra desde un autor o desde un museo, «siguiente» debe llevar a lo
     siguiente de ESE conjunto, no a lo siguiente del libro entero. */
  const g = BOOKS.genesis;
  /* Un conjunto de una sola obra no crea contexto: sirve para fijar el libro activo y
     medir el recorrido completo de ese mismo libro, sin comparar libros distintos. */
  const sinConjunto = () => {
    abrirEnConjunto('', [{ libro: 'genesis', i: 0 }], 'genesis', 0); // fija el libro
    openZoomForArtwork(0, 0);                                        // y limpia el conjunto
    return getAllViewsList().length;
  };
  const total = sinConjunto();
  check(total > 10, `sin conjunto se recorre el libro entero (${total} vistas)`);

  /* Un conjunto de tres obras sueltas del Génesis. */
  const tres = [0, 5, 9].map(i => ({ libro: 'genesis', i }));
  abrirEnConjunto('Prueba', tres, 'genesis', 0);
  const lista = getAllViewsList();
  const esperadas = tres.reduce((n, o) => n + BOOKS[o.libro].groups[o.i].length, 0);
  check(lista.length === esperadas,
    `con conjunto solo se recorren sus obras (${lista.length} vistas de ${esperadas}, no ${total})`);
  check(lista.every(v => tres.some(o => o.i === v.groupIdx)),
    'ninguna vista ajena al conjunto se cuela');

  /* Recorrerlo entero devuelve al punto de partida y nunca sale del conjunto. */
  const dentro = new Set(tres.map(o => o.i));
  let fuera = 0;
  for (let k = 0; k < lista.length; k++) {
    navigateSequential(1);
    const est = ejecutarEstado();
    if (!dentro.has(est)) fuera++;
  }
  check(fuera === 0, `dando la vuelta entera nunca se sale del conjunto (${fuera} salidas)`);

  /* Y un conjunto que cruza libros: un autor puede tener obra en dos. */
  const cruzado = [{ libro: 'genesis', i: 0 }, { libro: 'iliada', i: 0 }];
  abrirEnConjunto('Cruzado', cruzado, 'genesis', 0);
  const l2 = getAllViewsList();
  check(new Set(l2.map(v => v.libro)).size === 2, 'un conjunto puede cruzar libros');

  /* Abrir sin conjunto vuelve a recorrer el libro entero: no se queda pegado. */
  check(sinConjunto() === total, 'abrir desde la cuadrícula limpia el conjunto');
}

console.log('\n== Buscador ==');
{
  const grid = document.getElementById('genesis-grid');
  const tarjetas = () => (grid.innerHTML.match(/<article class="artwork-card">/g) || []).length;
  const buscar = q => { consultaLibro.genesis = q; renderBookGrid('genesis', true); return tarjetas(); };

  const todas = buscar('');
  check(todas === BOOKS.genesis.details.length, `sin consulta salen las ${todas} obras`);

  const reduce = (q, msg) => { const n = buscar(q); console.log(`   «${q}» → ${n}`);
    check(n > 0 && n < todas, msg + ` (${n} de ${todas})`); return n; };

  reduce('rembrandt', 'busca por autor sin escribir el campo');
  reduce('autor:rembrandt', 'el prefijo autor: acota al autor');
  reduce('velazquez', 'ignora los acentos: «velazquez» encuentra a Velázquez');
  reduce('"torre de babel"', 'las comillas buscan la frase exacta');
  reduce('sede:prado', 'el prefijo sede: acota al museo');
  reduce('año:<1500', 'el rango de año funciona con la eñe');
  reduce('ano:<1500', 'y también escrito sin ella');

  const conGrabado = buscar('diluvio');
  const sinGrabado = buscar('diluvio -grabado');
  check(sinGrabado <= conGrabado, `el guion excluye (${conGrabado} → ${sinGrabado})`);

  check(buscar('qwertyuiop') === 0, 'una consulta sin resultados no deja tarjetas');
  check(grid.innerHTML.includes('sin-resultados'), 'y lo dice en vez de dejarlo en blanco');

  check(buscar('') === todas, 'vaciar la búsqueda devuelve todas');

  /* La cronología y cada libro montan su propia caja. */
  /* Cada sección que tiene cuadrícula y obras lleva su buscador. Antes se exigían «al
     menos 4» porque el simulacro inventaba una cuadrícula para la portada, que no la
     tiene; ahora el simulacro devuelve null para lo que no existe y se cuenta lo real. */
  const conGrid = Object.keys(BOOKS).filter(id =>
    document.getElementById(id + '-grid') && BOOKS[id].details.length);
  const conCaja = conGrid.filter(id => document.getElementById('buscar-' + id));
  check(conGrid.length >= 3 && conCaja.length === conGrid.length,
    `hay buscador en cada sección con obras (${conCaja.join(', ')} de ${conGrid.join(', ')})`);
}

console.log('\n== Autores ==');
{
  const m = /const AUTORES = (\[[\s\S]*?\n    \]);/.exec(html);
  check(!!m, 'los autores están inyectados en la página');
  if (m) {
    const A = JSON.parse(m[1]);
    check(A.length > 0, `${A.length} autores con obra en la colección`);
    check(A.every(a => a.nombre && a.anios && a.oficio && a.bio),
      'todos tienen nombre, fechas, oficio y biografía');
    check(A.every(a => a.bio.length > 120), 'ninguna biografía es un relleno de una línea');

    /* Cada autor tiene que enlazar con obras que existan de verdad: el vínculo se hace por
       el campo `artist` de la ficha, y si alguien cambia ese texto el autor se quedaría
       colgado sin que se note. */
    let colgados = [], sinObra = [];
    for (const a of A) {
      if (!a.obras.length) { sinObra.push(a.nombre); continue; }
      for (const o of a.obras) {
        const b = BOOKS[o.libro];
        if (!b || !b.details.some(d => d.title === o.title)) colgados.push(`${a.nombre} → ${o.title}`);
      }
    }
    if (colgados.length) console.log('   ' + colgados.join('\n   '));
    check(colgados.length === 0, 'todas las obras enlazadas desde un autor existen');
    check(sinObra.length === 0, `ningún autor sin obra (${sinObra.join(', ') || 'ninguno'})`);

    const conRetrato = A.filter(a => a.retrato);
    const rotos = conRetrato.filter(a => !fs.existsSync(decodeURIComponent(a.retrato)));
    check(rotos.length === 0, `los ${conRetrato.length} retratos existen en disco`);
    check(conRetrato.every(a => a.retratoPie),
      'cada retrato dice qué es: autorretrato, retrato de otro, fotografía o efigie póstuma');

    /* Nadie anónimo debe colarse: la sección es de autores con nombre propio. */
    const anonimos = A.filter(a => /Nínive|Micenas|Uruk|Dura Europos|Babilon|Palacio|Templo|Hisarlik/i.test(a.nombre));
    check(anonimos.length === 0, 'no hay atribuciones culturales coladas como autores');

    check(html.includes("switchTab('autores-gallery'"), 'la pestaña Autores está en la Biblioteca');
  }
}

console.log('\n== Nomenclatura de las obras ==');
{
  /* Una obra se llama como se llama. Cuando dos comparten título —hay dos «Adán y Eva» de
     Cranach— la desambiguación va en el autor, la fecha y la sede, que ya se muestran
     debajo; meterla en el título entre paréntesis inventa un nombre que no existe. Se
     detecta comprobando que el paréntesis del título no repita nada de su propia ficha
     técnica, que es exactamente lo que pasaba con «Adán y Eva (Soumaya)». */
  const malos = [];
  for (const id of Object.keys(BOOKS)) {
    if (!BOOKS[id].esLibro) continue;
    for (const d of BOOKS[id].details) {
      const m = /\(([^)]+)\)\s*$/.exec(d.title || '');
      if (!m) continue;
      const dentro = m[1].toLowerCase();
      const ficha = `${d.artist || ''} ${d.meta || ''}`.toLowerCase();
      if (ficha.includes(dentro)) malos.push(`${d.title}  ←  «${m[1]}» ya está en la ficha`);
    }
  }
  if (malos.length) console.log('   ' + malos.join('\n   '));
  check(malos.length === 0,
    'ningún título lleva entre paréntesis un desambiguador que ya está en su ficha técnica');
}

console.log('\n== Barra espaciadora: pausar el banner ==');
{
  const banner = document.getElementById('banner');
  const aviso = document.getElementById('bannerAviso');
  const teclas = document.oyentes.keydown || [];
  let impedido = 0;
  const pulsar = k => teclas.forEach(f => f({
    key: k, metaKey:false, ctrlKey:false, altKey:false,
    preventDefault(){ impedido++; }
  }));

  document.getElementById('inicio-gallery').classList.add('active');
  document.getElementById('zoomModal').classList.remove('active');

  check(banner.classList.contains('pausado') === false, 'arranca sin pausa');
  pulsar(' ');
  check(banner.classList.contains('pausado') === true, 'la barra espaciadora pausa');
  check(aviso.hidden === false, 'y se avisa en pantalla de que está en pausa');
  pulsar(' ');
  check(banner.classList.contains('pausado') === false, 'volver a pulsarla reanuda');
  check(aviso.hidden === true, 'el aviso desaparece al reanudar');

  /* La barra espaciadora desplaza la página por defecto: hay que impedirlo cuando la
     usamos nosotros, o pausar el banner daría además un salto de scroll. */
  check(impedido >= 2, 'se impide el desplazamiento por defecto de la página');

  /* Con el visor de obra abierto la tecla es suya, no del banner. */
  document.getElementById('zoomModal').classList.add('active');
  pulsar(' ');
  check(banner.classList.contains('pausado') === false,
    'con el visor abierto la barra espaciadora no toca el banner');
  document.getElementById('zoomModal').classList.remove('active');

  check(html.includes('banner-atajos'), 'la pista del atajo está en la página');

  /* Al reanudar hay que devolverle a t0 el tiempo que estuvo parado; si no, la obra
     saltaría de golpe por todo el rato de la pausa. El reloj del simulacro no avanza,
     así que esto no se puede probar por comportamiento: se comprueba que la compensación
     sigue en el código, para que no se borre por descuido. */
  check(/t0 \+= Date\.now\(\) - pausadoEn/.test(html),
    'al reanudar se compensa el tiempo detenido');
}

console.log('\n== Biblioteca ==');
{
  const reales = Object.keys(BOOKS).filter(k => BOOKS[k].esLibro);
  const botones = [...html.matchAll(/class="book-btn[^"]*"[^>]*onclick="switchBook\('([a-z]+)'/g)].map(m => m[1]);

  /* Esta es la propiedad que se pidió: que añadir libros no alargue la barra de arriba.
     Si algún día vuelve a colarse un botón por libro, esto lo caza. */
  const conLibro = botones.filter(b => reales.includes(b));
  check(conLibro.length === 0,
    `ningún libro tiene botón propio en la barra superior (${botones.join(', ')})`);
  check(botones.includes('biblioteca'), 'la Biblioteca sí está en la barra');

  const rejilla = document.getElementById('bibliotecaLibros');
  const tarjetas = (rejilla.innerHTML.match(/biblio-card/g) || []).length;
  check(tarjetas === reales.length, `una tarjeta por libro (${tarjetas} de ${reales.length})`);
  check(reales.every(id => rejilla.innerHTML.includes(`data-libro="${id}"`)),
    'cada libro es alcanzable desde la Biblioteca');
  const portadas = [...rejilla.innerHTML.matchAll(/biblio-portada" style="background-image:url\('([^']+)'\)/g)]
    .map(m => decodeURIComponent(m[1]));
  /* Un libro dado de alta sin obras todavía no tiene portada que enseñar; los que tienen
     obras, sí, y tiene que existir en disco. */
  const conObras = reales.filter(id => BOOKS[id].details.length);
  check(portadas.length === conObras.length && portadas.every(u => hay(u)),
    `cada libro con obras lleva portada existente (${portadas.length} de ${conObras.length})`);

  /* El buscador solo tiene sentido cuando la lista deja de leerse de un vistazo. */
  check(document.getElementById('biblioFiltro').hidden === (reales.length <= 6),
    `el buscador aparece solo con más de 6 libros (ahora ${reales.length}, oculto=${document.getElementById('biblioFiltro').hidden})`);

  check(BOOKS.biblioteca && BOOKS.biblioteca.firstTab === 'biblioteca-gallery',
    'la Biblioteca es una sección de primer nivel');
}

console.log('\n== Índices del marcado de Génesis (tarjetas a mano) ==');
for (const m of html.matchAll(/swapCardThumb\('thumb-(\d+)',\s*'([^']+)',\s*this,\s*(\d+),\s*(\d+)\)/g)) {
  const [, n, src, g, s] = m;
  const e = BOOKS.genesis.groups[+g] && BOOKS.genesis.groups[+g][+s];
  check(!!e && e.src === src && +n - 1 === +g, `thumb-${n} -> groups[${g}][${s}] ${src.split('/').pop()}`);
}
for (const n of new Set([...html.matchAll(/toggleCardDrawer\((\d+)/g)].map(m => m[1])))
  check(html.includes(`id="drawer-${n}"`), `toggleCardDrawer(${n}) tiene su drawer`);

console.log('\n' + (fails === 0 ? '*** TODO CORRECTO ***' : `*** ${fails} FALLAS ***`));
process.exit(fails === 0 ? 0 : 1);
