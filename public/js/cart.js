/**
 * cart.js
 * Logica de shopping-cart.html: pinta el carrito, permite editar cantidades
 * y eliminar entradas. El servidor es siempre la autoridad; sessionStorage
 * solo es una copia de respaldo para pintar algo mientras se confirma.
 */
import { CART_USER, fetchCart, updateCartItem, deleteCartItem, ApiError } from "./api.js";
import { loadCartFromStorage, saveCartToStorage } from "./storage.js";
import { setCartBadge } from "./cart-badge.js";

const els = {
  status: document.getElementById("cartStatus"),
  tableWrapper: document.getElementById("cartTableWrapper"),
  tbody: document.getElementById("cartItemsBody"),
  empty: document.getElementById("cartEmpty"),
  total: document.getElementById("cartTotal"),
};

let serverReachable = true;

function money(amount) {
  return `$${Number(amount).toFixed(2)} MXN`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function setStatus(html) {
  els.status.innerHTML = html;
}

function renderCart(cart, { stale = false } = {}) {
  serverReachable = !stale;

  if (stale) {
    setStatus(
      `<div class="alert alert-warning d-flex justify-content-between align-items-center">
         <span>Datos sin actualizar: no se pudo confirmar el carrito con el servidor.</span>
         <button type="button" class="btn btn-sm btn-outline-dark" id="retryCartBtn">Reintentar</button>
       </div>`
    );
    document.getElementById("retryCartBtn").addEventListener("click", load);
  } else {
    setStatus("");
  }

  if (!cart || cart.items.length === 0) {
    els.tbody.innerHTML = "";
    els.tableWrapper.classList.add("d-none");
    els.empty.classList.remove("d-none");
    els.total.textContent = money(0);
    return;
  }

  els.empty.classList.add("d-none");
  els.tableWrapper.classList.remove("d-none");

  els.tbody.innerHTML = cart.items
    .map(
      (item) => `
      <tr data-product-id="${escapeHtml(item.productId)}">
        <td><img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" style="width:64px;height:64px;object-fit:cover;" class="rounded"></td>
        <td>${escapeHtml(item.title)}</td>
        <td>${money(item.pricePerUnit)} / ${escapeHtml(item.unit)}</td>
        <td>
          <span class="qty-display">${item.quantity}</span>
          <div class="qty-edit d-none mt-1">
            <div class="input-group input-group-sm" style="max-width:160px;">
              <input type="number" class="form-control qty-input" value="${item.quantity}" min="0" step="1">
            </div>
            <div class="mt-1">
              <button type="button" class="btn btn-sm btn-success btn-confirm-qty">Confirmar</button>
              <button type="button" class="btn btn-sm btn-secondary btn-cancel-qty">Cancelar</button>
            </div>
          </div>
          <div>
            <button type="button" class="btn btn-sm btn-link p-0 btn-edit-qty" ${serverReachable ? "" : "disabled"}>Editar</button>
          </div>
          <div class="text-danger small qty-error d-none"></div>
        </td>
        <td class="font-weight-bold subtotal-cell">${money(item.subtotal)}</td>
        <td><button type="button" class="btn btn-sm btn-outline-danger btn-remove" ${serverReachable ? "" : "disabled"}>Eliminar</button></td>
      </tr>`
    )
    .join("");

  els.total.textContent = money(cart.total);
  setCartBadge(cart.totalItems);
}

async function load() {
  const local = loadCartFromStorage(CART_USER);
  if (local) {
    renderCart(local);
  } else {
    setStatus('<p class="text-center text-muted my-4">Cargando carrito...</p>');
  }

  try {
    const cart = await fetchCart(CART_USER);
    saveCartToStorage(CART_USER, cart);
    renderCart(cart);
  } catch (error) {
    if (local) {
      renderCart(local, { stale: true });
    } else {
      setStatus(
        `<div class="alert alert-danger text-center">
           No se pudo cargar el carrito: ${escapeHtml(error instanceof ApiError ? error.message : "error desconocido")}.
           <button type="button" class="btn btn-sm btn-outline-danger ml-2" id="retryCartBtn">Reintentar</button>
         </div>`
      );
      document.getElementById("retryCartBtn").addEventListener("click", load);
      els.tableWrapper.classList.add("d-none");
      els.empty.classList.add("d-none");
    }
  }
}

async function refreshAfterChange() {
  const cart = await fetchCart(CART_USER);
  saveCartToStorage(CART_USER, cart);
  renderCart(cart);
}

// --- Delegacion de eventos: un solo listener para toda la tabla ---

els.tbody.addEventListener("click", async (event) => {
  const row = event.target.closest("tr");
  if (!row) return;
  const productId = row.dataset.productId;

  // Editar cantidad
  if (event.target.closest(".btn-edit-qty")) {
    row.querySelector(".qty-display").classList.add("d-none");
    row.querySelector(".btn-edit-qty").classList.add("d-none");
    row.querySelector(".qty-edit").classList.remove("d-none");
    row.querySelector(".qty-input").focus();
    return;
  }

  // Cancelar edicion: restaura el valor original, sin request
  if (event.target.closest(".btn-cancel-qty")) {
    const original = row.querySelector(".qty-display").textContent;
    row.querySelector(".qty-input").value = original;
    row.querySelector(".qty-error").classList.add("d-none");
    row.querySelector(".qty-edit").classList.add("d-none");
    row.querySelector(".qty-display").classList.remove("d-none");
    row.querySelector(".btn-edit-qty").classList.remove("d-none");
    return;
  }

  // Confirmar nueva cantidad
  if (event.target.closest(".btn-confirm-qty")) {
    const input = row.querySelector(".qty-input");
    const errorEl = row.querySelector(".qty-error");
    const quantity = Number(input.value);
    errorEl.classList.add("d-none");

    if (input.value.trim() === "" || !Number.isInteger(quantity) || quantity < 0) {
      errorEl.textContent = "Ingresa un entero mayor o igual a 0 (sin decimales ni negativos).";
      errorEl.classList.remove("d-none");
      return;
    }

    if (quantity === 0) {
      const confirmado = window.confirm("La cantidad es 0: ¿eliminar este producto del carrito?");
      if (!confirmado) return;
    }

    const confirmBtn = row.querySelector(".btn-confirm-qty");
    const cancelBtn = row.querySelector(".btn-cancel-qty");
    confirmBtn.disabled = true;
    cancelBtn.disabled = true;

    try {
      await updateCartItem(productId, quantity);
      await refreshAfterChange();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "No se pudo actualizar la cantidad.";
      errorEl.textContent = message;
      errorEl.classList.remove("d-none");
      confirmBtn.disabled = false;
      cancelBtn.disabled = false;
    }
    return;
  }

  // Eliminar entrada
  if (event.target.closest(".btn-remove")) {
    const confirmado = window.confirm("¿Eliminar este producto del carrito?");
    if (!confirmado) return;

    const btn = row.querySelector(".btn-remove");
    btn.disabled = true;
    try {
      await deleteCartItem(productId);
      await refreshAfterChange();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "No se pudo eliminar el producto.";
      window.alert(`${message}. Intenta de nuevo.`);
      btn.disabled = false;
    }
  }
});

load();
