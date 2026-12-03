/**
 * storage.js
 * Copia local (sessionStorage) de la ultima respuesta CONFIRMADA por el
 * servidor para el carrito. Nunca es la fuente de verdad: solo sirve para
 * pintar algo de inmediato mientras se vuelve a consultar al backend, o
 * para mostrar un aviso de "datos sin actualizar" si el servidor no
 * responde.
 */

const KEY_PREFIX = "ecommerce.cart.";

function keyFor(user) {
  return `${KEY_PREFIX}${user}`;
}

/** Guarda el carrito (objeto ya enriquecido por el servidor) para ese usuario. */
export function saveCartToStorage(user, cart) {
  try {
    sessionStorage.setItem(keyFor(user), JSON.stringify(cart));
  } catch (_) {
    // sessionStorage no disponible (modo privado, cuota excedida, etc.) - no es fatal.
  }
}

/**
 * Lee la copia local. Si la clave no existe o el JSON esta corrupto,
 * devuelve null en lugar de lanzar un error.
 */
export function loadCartFromStorage(user) {
  try {
    const raw = sessionStorage.getItem(keyFor(user));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

export function clearCartStorage(user) {
  try {
    sessionStorage.removeItem(keyFor(user));
  } catch (_) {
    // no-op
  }
}
