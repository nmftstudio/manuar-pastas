# Menú AR para casa de pastas

El cliente escanea un QR, apunta a la tarjeta y aparece un plato de pasta en 3D. Al tocarlo se
abren las pastas; en cada una elige relleno o masa, salsa y queso, ve el plato desarmado en
capas y manda el pedido por WhatsApp.

HTML, CSS y JavaScript puro. Sin frameworks ni build.

## Qué incluye

- 8 pastas en 3D: tallarines, ravioles, sorrentinos, ñoquis, capelettis, agnolottis, canelones y lasaña.
- 8 salsas; el plato cambia de color y detalle al elegirlas.
- Pedido con cantidades y total, guardado en el celular del cliente.
- Envío del pedido por WhatsApp.
- Entrada por QR, menú sin cámara y vista vertical o apaisada.

## Antes de publicar

En `menu.json`:

1. **`whatsapp`**: el número del local, con código de país y de área, solo dígitos
   (formato Argentina: `549` + característica + número). Vacío, WhatsApp pide elegir el contacto.
2. **Nombre, precios, unidades, rellenos y salsas**: los incluidos son de ejemplo.

## Publicar

Subir la carpeta `menu-pastas/` al repositorio del sitio. Para `nmft.ar` queda en
`https://nmft.ar/menu-pastas/`. Desde un celular la cámara exige HTTPS.

Para probar en la computadora, dentro de la carpeta: `python3 -m http.server` y abrir
http://localhost:8000 (con doble clic sobre `index.html` no funciona).

## Tarjeta de mesa

`tarjeta-mesa.png` trae el marcador y el QR a `https://nmft.ar/menu-pastas/?ar`.
Imprimir de unos 12 cm de ancho, en papel mate. Si la carpeta va en otra dirección hay que
generar otro QR.

## Editar el menú

Una pasta:

    {
      "id": "ravioles", "nombre": "Ravioles", "forma": "raviol",
      "unidad": "plancha", "precio": 5200, "salsa": "fileto",
      "descripcion": "La plancha de los domingos.",
      "opcion": { "titulo": "Relleno", "tipo": "relleno",
        "valores": [ { "nombre": "Verdura", "color": "#4f7a32" } ] }
    }

- `forma`: `cinta`, `raviol`, `sorrentino`, `noqui`, `capeletti`, `agnolotti`, `canelon`, `lasana`.
- `tipo`: `relleno` muestra una capa de relleno; `masa` cambia el color de la pasta.
- `salsa`: la que viene elegida al abrir.

Una salsa nueva se agrega solo en `menu.json`:

    { "id": "boscaiola", "nombre": "Boscaiola", "precio": 3300, "color": "#d9b98c", "trozos": "#6b4a2b" }

`trozos` agrega pedacitos de ese color, `grandes` los agranda y `hojas` suma hojas verdes.

`destacada` es el plato que aparece sobre el marcador. Una forma de pasta nueva se dibuja en
`FORMAS`, dentro de `platos.js`.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Pantallas y estilos |
| `app.js` | Cámara, menú, ficha y pedido |
| `platos.js` | Modelos 3D generados por código |
| `menu.json` | Datos del local |
| `tarjeta-mesa.png` | Marcador y QR para imprimir |
| `marcador.jpg`, `targets.mind` | Marcador y su versión compilada |
| `fraunces.woff2` | Tipografía (licencia SIL OFL, en `fraunces-LICENSE.txt`) |

Para cambiar el marcador, compilar la imagen en
https://hiukim.github.io/mind-ar-js-doc/tools/compile y reemplazar `targets.mind`.

## Si algo falla

- **No abre la cámara:** revisar el permiso y abrir en Chrome o Safari, no dentro de otra app.
- **No detecta el marcador:** más luz, sin reflejos y que el dibujo se vea entero.
- **No carga el menú:** revisar comas y comillas en `menu.json`.

## Tecnología y estado

[MindAR](https://github.com/hiukim/mind-ar-js) 1.2.5 y [three.js](https://threejs.org) 0.160.0
desde jsDelivr (se necesita conexión). Probado en navegador con una cámara simulada; falta
probarlo en celulares reales.

El pedido llega como un mensaje de texto que el cliente puede editar antes de enviarlo:
conviene confirmar el total al recibirlo.
