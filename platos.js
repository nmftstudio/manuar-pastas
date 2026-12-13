// Platos de pasta en 3D, generados por código (sin modelos externos).
// Cada plato se arma en capas: plato, pasta, relleno, salsa y queso.
import * as THREE from 'three';

const cache = new Map();
function mat(color, rugosidad = .6) {
  const clave = color + rugosidad;
  if (!cache.has(clave)) cache.set(clave, new THREE.MeshStandardMaterial({ color, roughness: rugosidad, side: THREE.DoubleSide }));
  return cache.get(clave);
}
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function malla(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}
const torneado = p => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48);
const esfera = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
const domo = r => new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const aclarar = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString();

/* ── plato ── */
function vajilla() {
  const g = new THREE.Group();
  g.add(malla(torneado([[0, -.02], [.34, -.02], [.56, .07], [.6, .075], [.57, .09], [.53, .085], [.34, .012], [0, .012]]), mat('#f8f4ea', .25)));
  const borde = malla(new THREE.TorusGeometry(.565, .012, 8, 64), mat('#2f6b3c', .35), 0, .086, 0);
  borde.rotation.x = Math.PI / 2;
  g.add(borde);
  return g;
}

/* ── pastas ── */
function cinta(curva, ancho) {
  const n = 40, v = [], idx = [], arriba = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) {
    const p = curva.getPoint(i / n);
    const lado = curva.getTangent(i / n).cross(arriba).normalize().multiplyScalar(ancho / 2);
    v.push(p.x + lado.x, p.y + .008, p.z + lado.z, p.x - lado.x, p.y - .008, p.z - lado.z);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

/** Acomoda n piezas en el plato: un anillo abajo y unas arriba. */
function amontonar(g, r, n, pieza) {
  const abajo = Math.ceil(n * .65);
  for (let i = 0; i < n; i++) {
    const alto = i >= abajo;
    const a = (i / (alto ? n - abajo : abajo)) * Math.PI * 2 + (alto ? .9 : 0);
    const d = alto ? .12 : .29;
    const p = pieza();
    p.position.set(Math.cos(a) * d, alto ? .11 : .045, Math.sin(a) * d);
    p.rotation.set((r() - .5) * .3, r() * 6.28, (r() - .5) * .3);
    g.add(p);
  }
  return g;
}

const FORMAS = {
  cinta(color, r) {
    const g = new THREE.Group();
    for (let i = 0; i < 52; i++) {
      const a0 = r() * 6.28, radio = .08 + r() * .28, y = .03 + r() * .1 * (1 - radio);
      const puntos = [0, 1, 2, 3, 4].map(k => {
        const a = a0 + k * .75, d = radio * (.75 + r() * .5);
        return new THREE.Vector3(Math.cos(a) * d, y + (r() - .5) * .07, Math.sin(a) * d);
      });
      g.add(malla(cinta(new THREE.CatmullRomCurve3(puntos), .048), mat(color, .5)));
    }
    return g;
  },
  raviol(color, r) {
    const borde = mat(color, .6), centro = mat(aclarar(color, .12), .5);
    return amontonar(new THREE.Group(), r, 9, () => {
      const p = new THREE.Group();
      p.add(malla(new THREE.BoxGeometry(.24, .025, .24), borde));
      for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) {
        p.add(malla(esfera(.021, 8, 6), borde, i * .035, 0, s * .12), malla(esfera(.021, 8, 6), borde, s * .12, 0, i * .035));
      }
      const panza = malla(domo(.095), centro, 0, .01, 0); panza.scale.y = .6; p.add(panza);
      return p;
    });
  },
  sorrentino(color, r) {
    return amontonar(new THREE.Group(), r, 7, () => {
      const p = new THREE.Group();
      p.add(malla(new THREE.CylinderGeometry(.155, .155, .022, 32), mat(color)));
      const aro = malla(new THREE.TorusGeometry(.14, .018, 8, 32), mat(color)); aro.rotation.x = Math.PI / 2;
      const panza = malla(domo(.11), mat(aclarar(color, .1), .5)); panza.scale.y = .7;
      p.add(aro, panza);
      return p;
    });
  },
  noqui(color, r) {
    const g = new THREE.Group();
    const geo = esfera(.085, 32, 20), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = v.y > 0 ? 1 - Math.pow(Math.abs(Math.sin(v.z * 75)), 6) * .16 : 1;
      p.setXYZ(i, v.x * 1.25, v.y * .75 * k, v.z);
    }
    geo.computeVertexNormals();
    for (const [n, d, y] of [[11, .31, .05], [7, .17, .09], [3, .06, .16]]) for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + d * 9;
      const m = malla(geo, mat(color), Math.cos(a) * d, y, Math.sin(a) * d);
      m.rotation.set((r() - .5) * .4, r() * 6.28, (r() - .5) * .4); g.add(m);
    }
    return g;
  },
  capeletti(color, r) {
    const g = new THREE.Group();
    const aro = new THREE.TorusGeometry(.062, .025, 8, 20), gorro = domo(.052);
    for (const [n, d, y] of [[12, .32, .045], [8, .19, .08], [4, .08, .135]]) for (let i = 0; i < n; i++) {
      const p = new THREE.Group(), a = i / n * 6.28 + d * 7;
      const a1 = malla(aro, mat(color)); a1.rotation.x = Math.PI / 2;
      const c = malla(gorro, mat(aclarar(color, .12)), 0, .008, -.015); c.scale.y = 1.35;
      p.add(a1, c); p.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
      p.rotation.set((r() - .5) * .7, r() * 6.28, (r() - .5) * .7); g.add(p);
    }
    return g;
  },
  agnolotti(color, r) {
    return amontonar(new THREE.Group(), r, 8, () => {
      const p = new THREE.Group();
      p.add(malla(new THREE.CylinderGeometry(.16, .16, .024, 24, 1, false, -Math.PI / 2, Math.PI), mat(color), 0, 0, -.06));
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + i / 10 * Math.PI;
        p.add(malla(esfera(.022, 8, 6), mat(color), Math.sin(a) * .16, 0, Math.cos(a) * .16 - .06));
      }
      const panza = malla(domo(.085), mat(aclarar(color, .12), .5), 0, .008, -.005); panza.scale.set(1.3, .65, .75);
      p.add(panza);
      return p;
    });
  },
  canelon(color, r, relleno) {
    const g = new THREE.Group();
    [-.22, 0, .22].forEach(z => {
      const tubo = malla(new THREE.CylinderGeometry(.1, .1, .66 - Math.abs(z) * .35, 28, 1, true), mat(color), 0, .11, z);
      tubo.rotation.z = Math.PI / 2;
      const dentro = malla(new THREE.CylinderGeometry(.078, .078, .665 - Math.abs(z) * .35, 20), mat(relleno, .9), 0, .11, z);
      dentro.rotation.z = Math.PI / 2;
      g.add(tubo, dentro);
    });
    return g;
  },
  lasana(color, r, relleno) {
    const g = new THREE.Group();
    const hoja = (material, y, alto, lado, onda) => {
      const geo = new THREE.BoxGeometry(lado, alto, lado * .82, 24, 1, 20), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 31) * Math.sin(p.getZ(i) * 27) * onda);
      geo.computeVertexNormals();
      g.add(malla(geo, material, 0, y, 0));
    };
    for (let i = 0; i < 4; i++) {
      hoja(mat(color), .04 + i * .085, .028, .62, .008);
      if (i < 3) { hoja(mat(relleno, .9), .07 + i * .085, .04, .59, .004); hoja(mat('#fbf0c9', .4), .095 + i * .085, .012, .605, .006); }
    }
    return g;
  }
};

/* ── relleno, salsa, queso ── */
function relleno(color, r) {
  const g = new THREE.Group(), geo = esfera(.055, 10, 8);
  for (let i = 0; i < 38; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * .24;
    g.add(malla(geo, mat(color, .9), Math.cos(a) * d, (1 - d * 3.5) * .05 * r(), Math.sin(a) * d));
  }
  return g;
}

const hojita = color => { const m = malla(esfera(.075, 14, 8), mat(color, .5)); m.scale.set(1, .14, .55); return m; };

function salsa(s, r, plana) {
  const g = new THREE.Group();
  const geo = domo(.29), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), d = Math.hypot(x, z) / .29;
    const k = 1 + (Math.sin(a * 5 + 1) * .14 + Math.sin(a * 9) * .08) * d;
    p.setXYZ(i, x * k, y * (plana ? .12 : .3) + Math.sin(x * 40) * Math.sin(z * 37) * .012 - d * d * .045, z * k);
  }
  geo.computeVertexNormals();
  g.add(malla(geo, mat(s.color, .28)));
  if (s.trozos) {
    const tam = s.grandes ? .055 : .026, cubo = new THREE.DodecahedronGeometry(tam);
    for (let i = 0; i < (s.grandes ? 9 : 34); i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * .23;
      const m = malla(cubo, mat(s.trozos, .8), Math.cos(a) * d, (plana ? .025 : .065) - d * d * .7, Math.sin(a) * d);
      m.rotation.set(r() * 3, r() * 3, 0); g.add(m);
    }
  }
  if (s.hojas) for (let i = 0; i < 3; i++) {
    const h = hojita('#3f8a32'); h.position.set(Math.cos(i * 2.1) * .075, plana ? .05 : .095, Math.sin(i * 2.1) * .075); h.rotation.y = -i * 2.1; g.add(h);
  }
  return g;
}

function queso(r) {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(.045, .009, .009);
  for (let i = 0; i < 130; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * .25;
    const m = malla(geo, mat('#fff1bd', .7), Math.cos(a) * d, (r() - .5) * .03 - d * d * .5, Math.sin(a) * d);
    m.rotation.set(r(), r() * 6.28, r()); g.add(m);
  }
  return g;
}

/**
 * Arma un plato. Devuelve un Group con userData.partes = capas de abajo hacia arriba.
 * @param pasta  elemento de menu.pastas
 * @param opcion índice de relleno o masa
 * @param s      elemento de menu.salsas o null
 */
export function crearPlato(pasta, opcion = 0, s = null, conQueso = false) {
  const r = azar(1234 + pasta.id.length * 77);
  const valor = pasta.opcion.valores[opcion];
  const esRelleno = pasta.opcion.tipo === 'relleno';
  const masa = esRelleno ? '#f0c65c' : valor.color;
  const plato = new THREE.Group(), partes = [];
  const capa = (id, objeto, y) => {
    const nodo = new THREE.Group();
    nodo.add(objeto); nodo.position.y = y; nodo.userData = { id, base: y };
    plato.add(nodo); partes.push(nodo);
  };
  capa('plato', vajilla(), 0);
  capa('pasta', (FORMAS[pasta.forma] || FORMAS.cinta)(masa, r, esRelleno ? valor.color : masa), .02);
  if (esRelleno) capa('relleno', relleno(valor.color, r), .07);
  const cima = { lasana: .34, canelon: .24, cinta: .17, noqui: .22, capeletti: .2 }[pasta.forma] || .18;
  if (s) capa('salsa', salsa(s, r, pasta.forma === 'lasana'), cima);
  if (conQueso) capa('queso', queso(r), cima + .1);
  plato.userData = { partes };
  return plato;
}

/**
 * t = 0 armado, t = 1 capas separadas en vertical.
 * `giro` inclina cada capa hacia la persona para que se vea desde arriba.
 */
export function separar(plato, t, giro = .55, hueco = .3) {
  plato.rotation.x = giro * (1 - t);
  plato.userData.partes.forEach((p, i) => {
    p.position.y = p.userData.base + t * hueco * i;
    p.rotation.x = giro * t;
    if (p.userData.id === 'relleno') { p.visible = t > .02; p.scale.setScalar(Math.max(t, .01)); }
  });
}

/** Libera la geometría de un plato que ya no se usa. */
export function descartar(objeto) {
  objeto.traverse(o => o.isMesh && o.geometry.dispose());
}
