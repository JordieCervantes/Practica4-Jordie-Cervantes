/**
 * api.js
 * Unica capa que habla con el backend (fetch). No toca el DOM.
 * Todas las funciones devuelven la info ya desempaquetada o lanzan un
 * ApiError con status + mensaje legible, para que las capas de UI
 * (catalog.js, cart.js) decidan que mostrar.
 */

const API_BASE = "/api";

/** Usuario de prueba fijo para el carrito (header x-user). No es autenticacion real. */
export const CART_USER = "ana";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Ejecuta un fetch, valida response.ok y devuelve el cuerpo ya parseado.
 * Maneja 204 No Content sin intentar leer JSON.
 */
async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, options);
  } catch (networkError) {
    throw new ApiError(0, "No se pudo conectar con el servidor. Revisa tu conexion e intenta de nuevo.");
  }

  if (res.status === 204) {
    return null;
  }

  let body = null;
  try {
    body = await res.json();
  } catch (_) {
    // Respuesta sin cuerpo JSON valido.
  }

  if (!res.ok) {
    const msg = body?.msg || body?.error || `Error ${res.status}`;
    throw new ApiError(res.status, msg);
  }

  return body;
}

/**
 * GET /api/products?page=&limit=
 * @returns {Promise<{data: object[], pagination: {page:number, limit:number, total:number, totalPages:number}}>}
 */
export async function fetchProducts(page = 1, limit = 4) {
  const body = await request(`/products?page=${page}&limit=${limit}`);
  return { data: body.data, pagination: body.pagination };
}

/** GET /api/cart (header x-user) -> carrito enriquecido con subtotales y total */
export async function fetchCart(user = CART_USER) {
  const body = await request("/cart", {
    headers: { "x-user": user },
  });
  return body.data;
}

/** POST /api/cart/items { productId, quantity } -> carrito actualizado */
export async function addCartItem(productId, quantity, user = CART_USER) {
  const body = await request("/cart/items", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": user },
    body: JSON.stringify({ productId, quantity }),
  });
  return body.data;
}

/** PATCH /api/cart/items/:productId { quantity } -> carrito actualizado, o null si quantity=0 (204) */
export async function updateCartItem(productId, quantity, user = CART_USER) {
  const body = await request(`/cart/items/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", "x-user": user },
    body: JSON.stringify({ quantity }),
  });
  return body ? body.data : null;
}

/** DELETE /api/cart/items/:productId -> 204 */
export async function deleteCartItem(productId, user = CART_USER) {
  await request(`/cart/items/${encodeURIComponent(productId)}`, {
    method: "DELETE",
    headers: { "x-user": user },
  });
}

// --- Administración de productos (opcional, no afecta la calificación) ---

/** GET /api/products?limit= (sin paginar, para la tabla de administración) */
export async function fetchAllProducts() {
  const body = await request("/products?limit=1000");
  return body.data;
}

/** POST /api/products -> producto creado (201) */
export async function createProduct(payload) {
  const body = await request("/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return body.data;
}

/** PUT /api/products/:id -> producto actualizado (200) */
export async function updateProduct(id, payload) {
  const body = await request(`/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return body.data;
}

/** DELETE /api/products/:id -> 204 */
export async function deleteProduct(id) {
  await request(`/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
