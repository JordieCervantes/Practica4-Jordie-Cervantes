/**
 * catalog.js
 * Logica de la pagina principal (home.html): pinta el catalogo paginado,
 * maneja el modal de "agregar al carrito" y el indicador del carrito.
 * Solo toca el DOM / responde a eventos; las llamadas HTTP viven en api.js.
 */
import { fetchProducts, addCartItem, fetchCart, ApiError } from "./api.js";
import { saveCartToStorage } from "./storage.js";
import { initCartBadge, setCartBadge } from "./cart-badge.js";

const LIMIT = 4;

const state = {
  page: 1,
  totalPages: 1,
  products: [], // productos de la pagina actual, para poder recuperarlos por id al abrir el modal
  selectedProduct: null,
};

const els = {
  status: document.getElementById("catalogStatus"),
  list: document.getElementById("mainList"),
  pagination: document.getElementById("paginationContainer"),
  pageIndicator: document.getElementById("pageIndicator"),
  cartLink: document.getElementById("cartLink"),
  modal: document.getElementById("addToCartModal"),
  modalTitle: document.getElementById("modalProductTitle"),
  modalImg: document.getElementById("modalProductImg"),
  modalPrice: document.getElementById("modalProductPrice"),
  modalStockMsg: document.getElementById("modalStockMsg"),
  modalErrorMsg: document.getElementById("modalErrorMsg"),
  modalQty: document.getElementById("modalQuantityInput"),
  modalConfirm: document.getElementById("modalConfirmBtn"),
};

function money(amount) {
  return `$${Number(amount).toFixed(2)} MXN`;
}

function setStatus(html) {
  els.status.innerHTML = html;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function renderLoading() {
  els.list.innerHTML = "";
  els.pagination.innerHTML = "";
  setStatus(
    '<div class="text-center my-5"><div class="spinner-border text-dark" role="status"></div><p class="mt-2">Cargando productos...</p></div>'
  );
}

function renderEmpty() {
  els.list.innerHTML = "";
  els.pagination.innerHTML = "";
  setStatus('<p class="text-center text-muted my-5">No hay productos en el catálogo por el momento.</p>');
}

function renderError(message, onRetry) {
  els.list.innerHTML = "";
  els.pagination.innerHTML = "";
  setStatus(
    `<div class="alert alert-danger text-center my-4">
       <p class="mb-2">No se pudo cargar el catálogo: ${escapeHtml(message)}</p>
       <button type="button" class="btn btn-outline-danger btn-sm" id="retryLoadBtn">Reintentar</button>
     </div>`
  );
  document.getElementById("retryLoadBtn").addEventListener("click", onRetry);
}

function renderProducts(products) {
  setStatus("");
  els.list.innerHTML = products
    .map(
      (p) => `
      <div class="col-md-3 col-sm-6 col-12 mb-4">
        <div class="card h-100">
          <img src="${escapeHtml(p.imageUrl)}" class="card-img-top" alt="${escapeHtml(p.title)}">
          <div class="card-body d-flex flex-column">
            <h5 class="card-title">${escapeHtml(p.title)}</h5>
            <p class="card-text text-muted small flex-grow-1">${escapeHtml(p.description)}</p>
            <p class="card-text font-weight-bold">${money(p.pricePerUnit)} / ${escapeHtml(p.unit)}</p>
            <p class="card-text small ${p.stock === 0 ? "text-danger" : "text-secondary"}">
              ${p.stock === 0 ? "Sin existencias" : `Disponibles: ${p.stock}`}
            </p>
            <button type="button" class="btn btn-dark btn-add-cart mt-auto" data-id="${escapeHtml(p.uuid)}" ${p.stock === 0 ? "disabled" : ""}>
              <i class="fas fa-cart-plus"></i> Agregar al carrito
            </button>
          </div>
        </div>
      </div>`
    )
    .join("");
}

function renderPagination() {
  const { page, totalPages } = state;
  const items = [];

  items.push(
    `<li class="page-item ${page <= 1 ? "disabled" : ""}">
       <a class="page-link" href="#" data-page="${page - 1}">Anterior</a>
     </li>`
  );

  for (let p = 1; p <= totalPages; p++) {
    items.push(
      `<li class="page-item ${p === page ? "active" : ""}">
         <a class="page-link" href="#" data-page="${p}">${p}</a>
       </li>`
    );
  }

  items.push(
    `<li class="page-item ${page >= totalPages ? "disabled" : ""}">
       <a class="page-link" href="#" data-page="${page + 1}">Siguiente</a>
     </li>`
  );

  els.pagination.innerHTML = `<ul class="pagination justify-content-center pagination-lg flex-wrap">${items.join("")}</ul>`;
  els.pageIndicator.textContent = `Página ${page} de ${totalPages}`;
}

async function loadPage(page) {
  renderLoading();
  try {
    const { data, pagination } = await fetchProducts(page, LIMIT);
    state.page = pagination.page;
    state.totalPages = pagination.totalPages;
    state.products = data;

    if (data.length === 0) {
      renderEmpty();
    } else {
      renderProducts(data);
    }
    renderPagination();
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Error desconocido.";
    renderError(message, () => loadPage(page));
  }
}

// --- Delegacion de eventos: un solo listener por contenedor, nunca uno por tarjeta. ---

els.list.addEventListener("click", (event) => {
  const btn = event.target.closest(".btn-add-cart");
  if (!btn) return;
  openModal(btn.dataset.id);
});

els.pagination.addEventListener("click", (event) => {
  const link = event.target.closest(".page-link");
  if (!link) return;
  event.preventDefault();
  if (link.closest(".page-item").classList.contains("disabled")) return;
  const page = parseInt(link.dataset.page, 10);
  if (page >= 1 && page <= state.totalPages) {
    loadPage(page);
  }
});

// --- Modal "agregar al carrito" ---

function openModal(productId) {
  const product = state.products.find((p) => p.uuid === productId);
  if (!product) return;

  state.selectedProduct = product;
  els.modalTitle.textContent = product.title;
  els.modalImg.src = product.imageUrl;
  els.modalImg.alt = product.title;
  els.modalPrice.textContent = `${money(product.pricePerUnit)} / ${product.unit}`;
  els.modalQty.value = 1;
  els.modalQty.max = product.stock;
  els.modalErrorMsg.classList.add("d-none");
  els.modalErrorMsg.textContent = "";

  if (product.stock === 0) {
    els.modalStockMsg.textContent = "Sin existencias";
    els.modalStockMsg.className = "text-danger font-weight-bold";
    els.modalQty.disabled = true;
    els.modalConfirm.disabled = true;
  } else {
    els.modalStockMsg.textContent = `Existencias disponibles: ${product.stock}`;
    els.modalStockMsg.className = "text-secondary";
    els.modalQty.disabled = false;
    els.modalConfirm.disabled = false;
  }

  window.jQuery(els.modal).modal("show");
}

function showModalError(message) {
  els.modalErrorMsg.textContent = message;
  els.modalErrorMsg.classList.remove("d-none");
}

els.modalConfirm.addEventListener("click", async () => {
  const product = state.selectedProduct;
  if (!product) return;

  const quantity = Number(els.modalQty.value);
  els.modalErrorMsg.classList.add("d-none");

  if (!Number.isInteger(quantity) || quantity <= 0) {
    showModalError("Ingresa una cantidad entera mayor a 0.");
    return;
  }
  if (quantity > product.stock) {
    showModalError(`Solo hay ${product.stock} unidades disponibles.`);
    return;
  }

  els.modalConfirm.disabled = true;
  els.modalConfirm.textContent = "Agregando...";

  try {
    await addCartItem(product.uuid, quantity);
    // Paso explicito pedido por la practica: tras la confirmacion del POST,
    // se vuelve a consultar GET /api/cart para obtener el detalle/totales.
    const cart = await fetchCart();
    saveCartToStorage("ana", cart);
    setCartBadge(cart.totalItems);

    window.jQuery(els.modal).modal("hide");
    showToast(`${product.title} se agregó al carrito.`);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "No se pudo agregar el producto.";
    showModalError(message);
  } finally {
    els.modalConfirm.disabled = product.stock === 0;
    els.modalConfirm.textContent = "Agregar";
  }
});

// --- Toast de confirmacion simple (sin dependencias extra) ---

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

// --- Enlace del carrito: refresca sessionStorage desde el servidor antes de navegar ---

els.cartLink.addEventListener("click", async (event) => {
  event.preventDefault();
  try {
    const cart = await fetchCart();
    saveCartToStorage("ana", cart);
  } catch (_) {
    // Si falla, igual navegamos: shopping-cart.html sabe mostrar el aviso de datos sin actualizar.
  }
  window.location.href = "shopping-cart.html";
});

// --- Inicio ---

initCartBadge();
loadPage(1);
