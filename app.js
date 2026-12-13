import * as THREE from 'three';
import { crearPlato, separar, descartar } from './platos.js';

const $ = id => document.getElementById(id);
const el = (tag, texto, clase) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (clase) e.className = clase; return e; };

const menu = await fetch('./menu.json', { cache: 'no-cache' }).then(r => r.json());
await document.fonts.load('800 40px Fraunces').catch(() => {});
const plata = n => `${menu.moneda} ${n.toLocaleString('es-AR')}`;
const salsaPorId = id => menu.salsas.find(s => s.id === id) || null;
document.title = `${menu.local} · Menú AR`;
$('titulo').textContent = menu.local;
$('bajada').textContent = menu.bajada;

/* ───────── Escena ───────── */
const escenario = new THREE.Group();
escenario.visible = false;
let renderer, scene, camera, ancla = null;
let estado = 'buscando';                 // buscando | hero | menu | detalle
let visto = false, abiertoEn = 0, elegidoEn = 0;
const sel = { pasta: null, opcion: 0, salsa: null, queso: false, cantidad: 1 };

function cartel(lineas, { alto = .16, fondo = '#14261d', color = '#f3e3b3' } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  const fuente = i => `800 ${i ? 38 : 52}px Fraunces, Georgia, serif`;
  c.width = Math.ceil(Math.max(...lineas.map((l, i) => (x.font = fuente(i), x.measureText(l).width)))) + 56;
  c.height = 34 + lineas.length * 58;
  x.fillStyle = fondo; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 30); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  lineas.forEach((l, i) => { x.font = fuente(i); x.fillStyle = i ? '#f0b429' : color; x.fillText(l, c.width / 2, 46 + i * 58); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(alto * c.width / c.height, alto, 1); s.renderOrder = 10;
  return s;
}
const borrarCartel = s => { s.material.map.dispose(); s.material.dispose(); };

/* Vapor */
const humo = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const vapor = new THREE.Group();
for (let i = 0; i < 9; i++) vapor.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: humo, transparent: true, depthWrite: false })));

/* Plato principal */
const hero = new THREE.Group();
const portada = menu.pastas.find(p => p.id === menu.destacada.pasta) || menu.pastas[0];
const heroPlato = crearPlato(portada, 0, salsaPorId(menu.destacada.salsa), true);
separar(heroPlato, 0);
const heroGiro = new THREE.Group(); heroGiro.add(heroPlato);
const heroCartel = cartel(['TOCAME'], { alto: .15, fondo: '#c0341d' });
hero.add(heroGiro, vapor, heroCartel);
escenario.add(hero);

/* Menú: todas las pastas */
const grilla = new THREE.Group();
escenario.add(grilla);
const items = menu.pastas.map((pasta, i) => {
  const nodo = new THREE.Group();
  const plato = crearPlato(pasta, 0, salsaPorId(pasta.salsa));
  separar(plato, 0, .75);
  plato.scale.setScalar(.58);
  const nombre = cartel([pasta.nombre, plata(pasta.precio)], { alto: .19 });
  nombre.position.y = -.24;
  const zona = new THREE.Mesh(new THREE.BoxGeometry(.72, .66, .5), new THREE.MeshBasicMaterial({ visible: false }));
  zona.position.y = -.06;
  nodo.add(plato, nombre, zona);
  nodo.userData = { i, destino: new THREE.Vector3() };
  grilla.add(nodo);
  return nodo;
});

let anchoGrilla = 1.6, altoGrilla = 2;
function acomodarGrilla() {
  const cols = innerWidth < innerHeight ? 2 : 4;
  const filas = Math.ceil(items.length / cols);
  items.forEach((n, i) => n.userData.destino.set((i % cols - (cols - 1) / 2) * .78, (filas - 1 - Math.floor(i / cols)) * .66, 0));
  anchoGrilla = cols * .78 + .02;
  altoGrilla = (filas - 1) * .66 + .7;
}
acomodarGrilla();

/* Detalle: el plato desarmado */
const detalle = new THREE.Group();
escenario.add(detalle);
let platoDetalle = null, etiquetas = [];

function armarDetalle() {
  etiquetas.forEach(borrarCartel);
  if (platoDetalle) descartar(platoDetalle);
  detalle.clear();
  const pasta = sel.pasta, salsa = salsaPorId(sel.salsa), valor = pasta.opcion.valores[sel.opcion];
  platoDetalle = crearPlato(pasta, sel.opcion, salsa, sel.queso);
  detalle.add(platoDetalle);
  const texto = {
    plato: null,
    pasta: pasta.opcion.tipo === 'masa' ? `${pasta.nombre} · ${valor.nombre.toLowerCase()}` : pasta.nombre,
    relleno: valor.nombre,
    salsa: salsa?.nombre,
    queso: menu.queso.nombre
  };
  etiquetas = platoDetalle.userData.partes.filter(p => texto[p.userData.id]).map(parte => {
    const e = cartel([texto[parte.userData.id]], { alto: .12 });
    e.center.set(0, .5);
    e.userData.parte = parte;
    detalle.add(e);
    return e;
  });
}

/* ───────── Ficha ───────── */
const precioUnidad = l => menu.pastas.find(p => p.id === l.pasta).precio + (salsaPorId(l.salsa)?.precio || 0) + (l.queso ? menu.queso.precio : 0);

function chips(contenedor, opciones, activa, alElegir) {
  contenedor.replaceChildren(...opciones.map(([valor, texto]) => {
    const b = el('button', texto, 'chip');
    b.setAttribute('aria-pressed', valor === activa);
    b.onclick = () => alElegir(valor);
    return b;
  }));
}

function pintarFicha() {
  const p = sel.pasta;
  $('f-nombre').textContent = p.nombre;
  $('f-unidad').textContent = `${p.unidad} · ${plata(p.precio)}`;
  $('f-desc').textContent = p.descripcion;
  $('f-opcion-titulo').textContent = p.opcion.titulo;
  chips($('f-opcion'), p.opcion.valores.map((v, i) => [i, v.nombre]), sel.opcion, v => cambiar({ opcion: v }));
  chips($('f-salsa'), [[null, 'Sin salsa'], ...menu.salsas.map(s => [s.id, `${s.nombre} +${plata(s.precio)}`])], sel.salsa, v => cambiar({ salsa: v }));
  chips($('f-queso'), [[false, 'Sin queso'], [true, `${menu.queso.nombre} +${plata(menu.queso.precio)}`]], sel.queso, v => cambiar({ queso: v }));
  $('f-cant').textContent = sel.cantidad;
  $('agregar').textContent = `Agregar · ${plata(precioUnidad({ ...sel, pasta: p.id }) * sel.cantidad)}`;
}

function cambiar(cambios) {
  const rearmar = 'opcion' in cambios || 'salsa' in cambios || 'queso' in cambios;
  Object.assign(sel, cambios);
  const scroll = $('ficha-cuerpo').scrollTop;
  if (rearmar) { armarDetalle(); elegidoEn = performance.now() - 900; }
  pintarFicha();
  $('ficha-cuerpo').scrollTop = scroll;
}
$('menos').onclick = () => cambiar({ cantidad: Math.max(1, sel.cantidad - 1) });
$('mas').onclick = () => cambiar({ cantidad: Math.min(20, sel.cantidad + 1) });

/* ───────── Pedido ───────── */
const CLAVE = 'pedido-pastas';
let pedido = [];
try {
  // descarta renglones guardados que ya no existan en menu.json
  pedido = JSON.parse(localStorage.getItem(CLAVE) || '[]').filter(l =>
    menu.pastas.find(p => p.id === l.pasta)?.opcion.valores[l.opcion] && (!l.salsa || salsaPorId(l.salsa)));
} catch { pedido = []; }

const describir = l => {
  const p = menu.pastas.find(x => x.id === l.pasta);
  return [`${p.nombre} (${p.unidad})`, p.opcion.valores[l.opcion].nombre, salsaPorId(l.salsa)?.nombre, l.queso && menu.queso.nombre].filter(Boolean).join(' · ');
};
const total = () => pedido.reduce((s, l) => s + precioUnidad(l) * l.cantidad, 0);

function pintarPedido() {
  try { localStorage.setItem(CLAVE, JSON.stringify(pedido)); } catch { /* modo privado */ }
  const n = pedido.reduce((s, l) => s + l.cantidad, 0);
  $('ver-pedido').textContent = `Mi pedido (${n})`;
  $('ver-pedido').hidden = !n;
  if (!n) $('pedido').hidden = true;
  $('lineas').replaceChildren(...pedido.map((l, i) => {
    const li = el('li'), quitar = el('button', 'Quitar', 'chip');
    quitar.onclick = () => { pedido.splice(i, 1); pintarPedido(); };
    li.append(el('span', `${l.cantidad} × ${describir(l)}`), el('strong', plata(precioUnidad(l) * l.cantidad)), quitar);
    return li;
  }));
  $('total').textContent = plata(total());
  const mensaje = [`Hola ${menu.local}, quiero pedir:`, ...pedido.map(l => `• ${l.cantidad} × ${describir(l)} — ${plata(precioUnidad(l) * l.cantidad)}`), `Total: ${plata(total())}`].join('\n');
  $('enviar').href = `https://wa.me/${String(menu.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
}

$('agregar').onclick = () => {
  const linea = { pasta: sel.pasta.id, opcion: sel.opcion, salsa: sel.salsa, queso: sel.queso };
  const igual = pedido.find(l => Object.keys(linea).every(k => l[k] === linea[k]));
  if (igual) igual.cantidad += sel.cantidad; else pedido.push({ ...linea, cantidad: sel.cantidad });
  pintarPedido();
  ir('menu');
  $('ayuda').textContent = 'Agregado a tu pedido';
};
$('ver-pedido').onclick = () => $('pedido').hidden = false;
$('cerrar-pedido').onclick = () => $('pedido').hidden = true;
$('vaciar').onclick = () => { pedido = []; pintarPedido(); };

/* ───────── Estados ───────── */
function ir(nuevo) {
  estado = nuevo;
  hero.visible = nuevo === 'hero';
  grilla.visible = nuevo === 'menu';
  detalle.visible = nuevo === 'detalle';
  $('ficha').hidden = nuevo !== 'detalle';
  $('volver').hidden = !(nuevo === 'menu' || nuevo === 'detalle');
  if (nuevo === 'menu') { abiertoEn = performance.now(); items.forEach(n => { n.position.set(0, 0, 0); n.scale.setScalar(.01); }); }
  $('ayuda').textContent = { buscando: 'Apuntá la cámara al marcador', hero: 'Tocá el plato para ver las pastas', menu: 'Elegí una pasta', detalle: '' }[nuevo];
}

function elegir(i) {
  const pasta = menu.pastas[i];
  Object.assign(sel, { pasta, opcion: 0, salsa: salsaPorId(pasta.salsa)?.id ?? null, queso: false, cantidad: 1 });
  elegidoEn = performance.now();
  armarDetalle(); pintarFicha(); ir('detalle');
  $('ficha-cuerpo').scrollTop = 0;
}
$('volver').onclick = () => ir(estado === 'detalle' ? 'menu' : 'hero');

/* ───────── Toques ───────── */
const rayo = new THREE.Raycaster();
let inicio = null;
function escucharToques() {
  addEventListener('pointerdown', e => inicio = e.target.closest('button, a, #ficha, #pedido') ? null : [e.clientX, e.clientY]);
  addEventListener('pointerup', e => {
    if (!inicio || Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]) > 14 || !escenario.visible) return;
    const r = renderer.domElement.getBoundingClientRect();
    rayo.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    if (estado === 'hero' && rayo.intersectObject(heroPlato, true).length) ir('menu');
    else if (estado === 'menu') {
      let o = rayo.intersectObjects(items, true)[0]?.object;
      while (o && o.userData.i === undefined) o = o.parent;
      if (o) elegir(o.userData.i);
    }
  });
}

/* ───────── Posición ───────── */
const pos = new THREE.Vector3(), giro = new THREE.Quaternion(), tam = new THREE.Vector3();
const metaPos = new THREE.Vector3(), metaGiro = new THREE.Quaternion();
let metaTam = 1;

/** Media pantalla visible (ancho y alto) a distancia 1 de la cámara. */
function visible() {
  const r = renderer.domElement.getBoundingClientRect();
  const tanV = (1 / camera.projectionMatrix.elements[5]) * (innerHeight / r.height);
  return { tanV, tanH: tanV * innerWidth / innerHeight };
}

/** Fija el contenido frente a la cámara dentro del espacio que deja libre la interfaz. */
function enPantalla(ancho, alto, centroY) {
  const { tanH, tanV } = visible();
  let x0 = 0, x1 = innerWidth, y0 = 68, y1 = innerHeight - 70;   // márgenes para botones
  if (estado === 'detalle') {
    if (innerWidth < innerHeight) y1 = innerHeight - $('ficha').offsetHeight - 8;
    else { x1 = innerWidth - $('ficha').offsetWidth; y1 = innerHeight - 10; }
  }
  const usoW = (x1 - x0) / innerWidth * .94, usoH = (y1 - y0) / innerHeight;
  const d = Math.max(ancho / (2 * tanH * usoW), alto / (2 * tanV * usoH));
  const cx = ((x0 + x1) / innerWidth - 1) * tanH * d;
  const cy = (1 - (y0 + y1) / innerHeight) * tanV * d;
  metaTam = 500;
  metaGiro.identity();
  metaPos.set(cx, cy - centroY, -d).multiplyScalar(metaTam);
}

/** Sobre el marcador: el plato se apoya y nunca se ve de canto ni desde abajo. */
const arriba = new THREE.Vector3(), haciaCam = new THREE.Vector3();
function enMarcador() {
  ancla.group.matrix.decompose(pos, giro, tam);
  haciaCam.copy(pos).negate().normalize().applyQuaternion(giro.clone().invert());
  arriba.set(0, 0, 1);
  const minimo = THREE.MathUtils.degToRad(75);
  if (arriba.angleTo(haciaCam) < minimo) {
    const eje = new THREE.Vector3(0, 1, 0).addScaledVector(haciaCam, -haciaCam.y).normalize();
    arriba.copy(haciaCam).multiplyScalar(Math.cos(minimo)).addScaledVector(eje, Math.sin(minimo));
  }
  const frente = haciaCam.clone().addScaledVector(arriba, -haciaCam.dot(arriba)).normalize();
  const lado = new THREE.Vector3().crossVectors(arriba, frente).normalize();
  metaGiro.copy(giro).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(lado, arriba, frente)));

  const [ancho, alto, centroY] = estado === 'menu' ? [anchoGrilla, altoGrilla, altoGrilla / 2 - .35] : [1.3, 1, .25];
  const { tanH, tanV } = visible(), d = -pos.z;
  metaTam = Math.min(tam.x, 2 * d * tanH * .92 / ancho, 2 * d * tanV * (estado === 'menu' ? .6 : .66) / alto);
  const centro = new THREE.Vector3(0, centroY * metaTam, 0).applyQuaternion(metaGiro).add(pos);
  const libreX = Math.max(0, -centro.z * tanH - ancho * metaTam / 2);
  const libreY = Math.max(0, -centro.z * tanV * .8 - alto * metaTam / 2);
  metaPos.copy(pos);
  metaPos.x += THREE.MathUtils.clamp(centro.x, -libreX, libreX) - centro.x;
  metaPos.y += THREE.MathUtils.clamp(centro.y, -libreY, libreY) - centro.y;
}

function colocar() {
  if (estado === 'buscando') return;
  const sobre = ancla?.group.visible;
  if (estado === 'detalle') {
    const partes = platoDetalle.userData.partes.length;
    const anchoEtiqueta = Math.max(...etiquetas.map(e => e.scale.x));
    // de abajo del plato inclinado hasta arriba de la última capa
    const abajo = -.42, cima = platoDetalle.userData.partes[partes - 1].userData.base + .3 * (partes - 1) + .12;
    // plato a la izquierda, nombres a la derecha
    platoDetalle.position.x = -(anchoEtiqueta + .06) / 2;
    enPantalla(1.2 + anchoEtiqueta + .06, cima - abajo, (cima + abajo) / 2);
  }
  else if (sobre) enMarcador();
  else if (ancla && estado === 'hero') { escenario.visible = false; return; }
  else if (estado === 'menu') enPantalla(anchoGrilla, altoGrilla, altoGrilla / 2 - .35);
  else enPantalla(1.35, 1, .25);

  const primera = !escenario.visible, k = primera ? 1 : .22;
  escenario.visible = true;
  escenario.position.lerp(metaPos, k);
  escenario.quaternion.slerp(metaGiro, k);
  escenario.scale.setScalar(THREE.MathUtils.lerp(primera ? metaTam : escenario.scale.x, metaTam, k));
}

/* ───────── Animación ───────── */
const suave = t => { t = THREE.MathUtils.clamp(t, 0, 1); return 1 - (1 - t) ** 3; };
function cuadro(ahora) {
  colocar();
  if (estado === 'hero') {
    heroPlato.rotation.y = ahora / 2200;
    heroPlato.rotation.x = 0;
    heroGiro.rotation.x = .5;
    heroCartel.position.y = .68 + Math.sin(ahora / 300) * .025;
    vapor.children.forEach((s, i) => {
      const t = (ahora / 2600 + i / 9) % 1;
      s.position.set(Math.sin(i * 2.4) * .2 + Math.sin(t * 5 + i) * .05, .16 + t * .48, Math.cos(i * 2.4) * .1);
      s.scale.setScalar(.1 + t * .2);
      s.material.opacity = Math.sin(t * Math.PI) * .55;
    });
  }
  if (estado === 'menu') items.forEach((n, i) => {
    const t = suave((ahora - abiertoEn - i * 60) / 500);
    n.position.lerpVectors(new THREE.Vector3(), n.userData.destino, t);
    n.scale.setScalar(.01 + t * .99);
  });
  if (estado === 'detalle') {
    const t = suave((ahora - elegidoEn - 150) / 800);
    separar(platoDetalle, t);
    platoDetalle.userData.partes.forEach((p, i) => { if (i) p.rotation.y = Math.sin(ahora / 1800) * .25; });
    etiquetas.forEach(e => {
      e.position.set(platoDetalle.position.x + .66, e.userData.parte.position.y + .05, 0);
      e.material.opacity = t;
    });
  }
  renderer.render(scene, camera);
}

function empezar() {
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4630, 2.1));
  const sol = new THREE.DirectionalLight(0xffffff, 1.7); sol.position.set(1, 2, 2);
  scene.add(sol, escenario);
  $('inicio').hidden = true;
  $('hud').hidden = false;
  addEventListener('resize', () => { acomodarGrilla(); if (estado === 'menu') abiertoEn = performance.now() - 5000; });
  escucharToques();
  pintarPedido();
  renderer.setAnimationLoop(cuadro);
}

$('btn-ar').onclick = async () => {
  const boton = $('btn-ar');
  boton.disabled = true; boton.textContent = 'Abriendo la cámara…';
  $('error').hidden = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara');
    const { MindARThree } = await import('mindar-image-three');
    const mindar = new MindARThree({
      container: $('ar'), imageTargetSrc: './targets.mind',
      uiLoading: 'no', uiScanning: 'no', uiError: 'no',
      filterMinCF: .001, filterBeta: .01, missTolerance: 10
    });
    ({ renderer, scene, camera } = mindar);
    ancla = mindar.addAnchor(0);
    ancla.onTargetFound = () => {
      if (!visto) { visto = true; ir('hero'); }
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(30);
    };
    await mindar.start();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    ir('buscando'); empezar();
  } catch (e) {
    console.warn('No se pudo iniciar la cámara', e);
    $('ar').replaceChildren();
    ancla = null;
    boton.disabled = false; boton.textContent = 'Reintentar con cámara';
    $('error').hidden = false;
  }
};

$('btn-3d').onclick = () => {
  ancla = null;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  $('ar').replaceChildren(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 10, 100000);
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  document.body.classList.add('sin-camara');
  visto = true; ir('hero'); empezar();
};

if (new URLSearchParams(location.search).has('ar')) $('btn-ar').click();
