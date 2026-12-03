# Práctica 4 — Front-end conectado a la API (DASW)

Tienda DASW: catálogo paginado + carrito interactivo. El front-end de la
Práctica 1 (HTML/Bootstrap) se conectó con JavaScript (fetch + DOM) a la API
de productos y carrito que viene de la Práctica 3, extendida aquí con
paginación y los endpoints de carrito que pedía esta práctica
(GET/POST/PATCH/DELETE `/api/cart...`, con `quantity`, subtotales, stock y
409).

## Instalación y ejecución

```bash
npm install
npm start          # equivalente a: node server.js
```

- **Puerto:** `8080` (configurable con la variable de entorno `PORT`).
- **URL de la aplicación:** http://localhost:8080/home.html
  (la página del carrito es http://localhost:8080/shopping-cart.html).
- El front-end y la API corren en **el mismo proceso de Express**
  (`express.static` sirve `public/`), así que basta con abrir esa URL en el
  navegador — nunca con `file://`.
- **Usuario de prueba del carrito:** header `x-user: ana` (fijo en
  `public/js/api.js`, constante `CART_USER`). No es autenticación real, solo
  identifica "de quién" es el carrito en el servidor.

No se usan variables de entorno con secretos, por lo que no se incluye
`.env.example`.

## Estructura del proyecto

```
practica4-app/
├─ server.js                  # Express: estáticos (public/) + /api/products + /api/cart
├─ src/
│  ├─ routes/                 # product.route.js, cart.route.js
│  ├─ controllers/            # product.controller.js, cart.controller.js
│  ├─ services/                # product.service.js (paginación/filtros), carrito.service.js (reglas de negocio del carrito)
│  ├─ models/                  # Product, Carrito
│  ├─ dtos/                    # ServerResponseDto ({status, msg, data, error[, pagination]})
│  ├─ utils/                   # generate.uuid.js, cart-error.js
│  └─ data/
│     ├─ products.json         # catálogo (persistencia en archivo JSON, fs/promises)
│     └─ carrito.json          # carritos por usuario (persistencia en archivo JSON, fs/promises)
├─ public/                     # Front-end de la Práctica 1, ya conectado a la API
│  ├─ home.html                # catálogo + paginación + modal "agregar al carrito"
│  ├─ shopping-cart.html       # vista del carrito
│  ├─ admin.html                # administración de productos (CRUD, opcional)
│  ├─ css/styles.css
│  ├─ js/
│  │  ├─ api.js                # única capa que llama fetch; no toca el DOM
│  │  ├─ storage.js            # sessionStorage: guardar/leer/limpiar con try/catch
│  │  ├─ cart-badge.js         # indicador del carrito compartido entre páginas
│  │  ├─ catalog.js            # lógica de home.html (paginación, modal, agregar)
│  │  ├─ cart.js               # lógica de shopping-cart.html (editar, eliminar, totales)
│  │  └─ admin.js              # lógica de admin.html (tabla + alta/edición/eliminación)
│  └─ vendor/                  # Bootstrap 4, jQuery, Popper y Font Awesome servidos localmente
│                               # (sin depender de un CDN externo)
├─ test/requests.http          # Verifica con REST Client los endpoints que consume la interfaz
└─ evidencias.pdf
```

## Dónde se guardan los datos

- **Catálogo** (`src/data/products.json`) y **carritos** (`src/data/carrito.json`)
  se guardan en disco como JSON plano, leídos/escritos con `fs/promises`
  (`_loadFile` / `_saveFile` en `product.service.js` y `carrito.service.js`).
  El servidor sigue siendo la única autoridad sobre precios, subtotales,
  totales y validación de stock.
- Un producto (**Pera**) se dejó a propósito con `stock: 0` para poder
  demostrar el botón "Sin existencias" y el error 409 por stock insuficiente.

## Cómo opera sessionStorage (requisito de la práctica)

`public/js/storage.js` guarda, bajo la clave `ecommerce.cart.ana`, una copia
de la **última respuesta confirmada por el servidor** para el carrito
(`JSON.stringify` de lo que devuelve `GET /api/cart`). Esa copia:

- Se usa solo para pintar algo de inmediato al abrir/recargar
  `shopping-cart.html`, mientras se vuelve a pedir `GET /api/cart`. La
  respuesta del servidor siempre reemplaza la copia local.
- Nunca es la fuente de verdad: todas las mutaciones (agregar, editar,
  eliminar) se hacen contra el servidor primero; sessionStorage solo se
  actualiza **después** de que el servidor confirma.
- Se lee con `JSON.parse` dentro de `try/catch`: una clave ausente o un JSON
  dañado no rompe la página, simplemente se trata como "no hay copia local".
- Si el servidor no responde al abrir el carrito, se muestra la copia local
  con el aviso "Datos sin actualizar" y se deshabilitan Editar/Eliminar hasta
  reintentar con éxito.

## Qué se implementó

- Catálogo paginado desde el servidor (4 productos por página), con estados
  de carga, catálogo vacío y error con reintento.
- Modal de "agregar al carrito" con validación de cantidad entera positiva y
  de stock (incluye el caso `stock: 0`).
- Carrito con `x-user` fijo: agregar (incrementa sin duplicar), editar
  cantidad (con Confirmar/Cancelar y el caso `quantity: 0` como eliminación
  confirmada) y eliminar, todo contra `/api/cart`.
- Subtotales y total siempre calculados y confirmados por el servidor.
- Manejo explícito de 200/201/204/400/404/409 y de fallos de red, sin dejar
  el detalle solo en `console.log`.

### Extra implementado (opcional, no afecta la calificación)

- **Administración de productos (CRUD completo):** `admin.html` (enlazada
  desde la barra de navegación) lista el catálogo completo y permite crear,
  editar y eliminar productos, con confirmación antes de eliminar.
  - Backend: `POST /api/products`, `PUT /api/products/:id` y
    `DELETE /api/products/:id`, agregados sobre el mismo
    `product.service.js` / `product.controller.js` de la Práctica 3.
  - Validación: el servidor reutiliza las reglas del modelo `Product`
    (título, descripción, imagen, unidad y categoría no vacíos; stock y
    precio numéricos ≥ 0) y responde 400 con el mensaje correspondiente si
    se incumplen; `admin.js` valida lo mismo del lado del cliente antes de
    enviar la petición.

### No implementado (opcional, no afecta la calificación)

- No se publicó una URL pública; la ejecución local descrita arriba es
  suficiente según el enunciado ("la publicación no otorga ni resta puntos
  en la rúbrica").
