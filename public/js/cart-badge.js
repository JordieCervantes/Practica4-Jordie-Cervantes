/**
 * cart-badge.js
 * Logica compartida entre home.html y shopping-cart.html para mantener
 * el indicador (badge) del carrito en la barra de navegacion.
 */
import { CART_USER, fetchCart } from "./api.js";
import { loadCartFromStorage, saveCartToStorage } from "./storage.js";

export function setCartBadge(totalItems) {
  document.querySelectorAll(".js-cart-badge").forEach((el) => {
    el.textContent = String(totalItems ?? 0);
  });
}

/**
 * Pinta de inmediato con lo que haya en sessionStorage (si hay) y despues
 * refresca contra el servidor, que siempre tiene la ultima palabra.
 */
export async function initCartBadge() {
  const local = loadCartFromStorage(CART_USER);
  if (local) {
    setCartBadge(local.totalItems);
  }

  try {
    const cart = await fetchCart(CART_USER);
    saveCartToStorage(CART_USER, cart);
    setCartBadge(cart.totalItems);
  } catch (_) {
    // Si el servidor no responde dejamos el valor local (o 0) sin tronar la pagina.
  }
}
