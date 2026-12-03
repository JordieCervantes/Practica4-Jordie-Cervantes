/**
 * admin.js
 * Logica de la pagina de administracion (admin.html): tabla de productos y
 * formulario de alta/edicion/eliminacion contra /api/products.
 * Es una funcionalidad OPCIONAL de la practica (no afecta la calificacion),
 * pero sigue el mismo patron que catalog.js / cart.js: api.js es la unica
 * capa que llama fetch, y aqui solo se maneja DOM/eventos, con delegacion
 * de eventos sobre la tabla (un solo listener, no uno por fila).
 */
import {
  fetchAllProducts,
  createProduct as apiCreateProduct,
  updateProduct as apiUpdateProduct,
  deleteProduct as apiDeleteProduct,
  ApiError,
} from "./api.js";
import { initCartBadge } from "./cart-badge.js";

const state = {
  products: [],
  editingUuid: null, // null => el formulario esta en modo "nuevo producto"
};

const els = {
  status: document.getElementById("adminStatus"),
  tableBody: document.getElementById("productsTableBody"),
  newBtn: document.getElementById("newProductBtn"),
  formCard: document.getElementById("productFormCard"),
  formTitle: document.getElementById("productFormTitle"),
  form: document.getElementById("productForm"),
  formError: document.getElementById("formErrorMsg"),
  submitBtn: document.getElementById("formSubmitBtn"),
  cancelBtn: document.getElementById("formCancelBtn"),
  fUuid: document.getElementById("productUuid"),
  fTitle: document.getElementById("fieldTitle"),
  fDescription: document.getElementById("fieldDescription"),
  fImageUrl: document.getElementById("fieldImageUrl"),
  fUnit: document.getElementById("fieldUnit"),
  fStock: document.getElementById("fieldStock"),
  fPrice: document.getElementById("fieldPrice"),
  fCategory: document.getElementById("fieldCategory"),
};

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

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

// --- Tabla de productos ---

function renderLoading() {
  els.tableBody.innerHTML = "";
  setStatus(
    '<div class="text-center my-4"><div class="spinner-border text-dark" role="status"></div><p class="mt-2">Cargando productos...</p></div>'
  );
}

function renderError(message, onRetry) {
  els.tableBody.innerHTML = "";
  setStatus(
    `<div class="alert alert-danger text-center">
       <p class="mb-2">No se pudo cargar el catálogo: ${escapeHtml(message)}</p>
       <button type="button" class="btn btn-outline-danger btn-sm" id="retryLoadBtn">Reintentar</button>
     </div>`
  );
  document.getElementById("retryLoadBtn").addEventListener("click", onRetry);
}

function renderTable(products) {
  setStatus("");

  if (products.length === 0) {
    els.tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No hay productos en el catálogo.</td></tr>`;
    return;
  }

  els.tableBody.innerHTML = products
    .map(
      (p) => `
      <tr data-id="${escapeHtml(p.uuid)}">
        <td>
          <div class="d-flex align-items-center">
            <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}" style="width:40px;height:40px;object-fit:cover" class="rounded mr-2" />
            <div>
              <div class="font-weight-bold">${escapeHtml(p.title)}</div>
              <div class="text-muted small">${escapeHtml(p.description)}</div>
            </div>
          </div>
        </td>
        <td>${escapeHtml(p.category)}</td>
        <td>${escapeHtml(p.unit)}</td>
        <td class="text-right ${p.stock === 0 ? "text-danger font-weight-bold" : ""}">${p.stock}</td>
        <td class="text-right">${money(p.pricePerUnit)}</td>
        <td class="text-right text-nowrap">
          <button type="button" class="btn btn-sm btn-outline-dark btn-edit" title="Editar">
            <i class="fas fa-pen"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger btn-delete" title="Eliminar">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>`
    )
    .join("");
}

async function loadProducts() {
  renderLoading();
  try {
    const products = await fetchAllProducts();
    state.products = products;
    renderTable(products);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Error desconocido.";
    renderError(message, loadProducts);
  }
}

// Delegacion de eventos: un solo listener sobre el tbody, no uno por fila.
els.tableBody.addEventListener("click", async (event) => {
  const row = event.target.closest("tr[data-id]");
  if (!row) return;
  const id = row.dataset.id;
  const product = state.products.find((p) => p.uuid === id);
  if (!product) return;

  if (event.target.closest(".btn-edit")) {
    openForm(product);
    return;
  }

  if (event.target.closest(".btn-delete")) {
    const confirmado = window.confirm(`¿Eliminar "${product.title}" del catálogo? Esta acción no se puede deshacer.`);
    if (!confirmado) return;

    try {
      await apiDeleteProduct(id);
      showToast(`"${product.title}" se eliminó del catálogo.`);
      await loadProducts();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "No se pudo eliminar el producto.";
      window.alert(message);
    }
  }
});

// --- Formulario de alta / edicion ---

function openForm(product = null) {
  state.editingUuid = product ? product.uuid : null;
  els.formTitle.textContent = product ? `Editar: ${product.title}` : "Nuevo producto";
  els.submitBtn.textContent = product ? "Guardar cambios" : "Crear producto";
  els.formError.classList.add("d-none");
  els.formError.textContent = "";

  els.fUuid.value = product ? product.uuid : "";
  els.fTitle.value = product ? product.title : "";
  els.fDescription.value = product ? product.description : "";
  els.fImageUrl.value = product ? product.imageUrl : "";
  els.fUnit.value = product ? product.unit : "";
  els.fStock.value = product ? product.stock : "";
  els.fPrice.value = product ? product.pricePerUnit : "";
  els.fCategory.value = product ? product.category : "";

  els.formCard.classList.remove("d-none");
  els.formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  els.fTitle.focus();
}

function closeForm() {
  state.editingUuid = null;
  els.form.reset();
  els.formCard.classList.add("d-none");
}

function showFormError(message) {
  els.formError.textContent = message;
  els.formError.classList.remove("d-none");
}

/**
 * Validacion del lado del cliente (espejo de las reglas del modelo Product
 * en el servidor: campos de texto no vacios, stock/precio numericos >= 0).
 * El servidor vuelve a validar y es quien tiene la ultima palabra.
 */
function readAndValidateForm() {
  const payload = {
    title: els.fTitle.value.trim(),
    description: els.fDescription.value.trim(),
    imageUrl: els.fImageUrl.value.trim(),
    unit: els.fUnit.value.trim(),
    stock: Number(els.fStock.value),
    pricePerUnit: Number(els.fPrice.value),
    category: els.fCategory.value.trim(),
  };

  if (!payload.title) return { error: "El título es obligatorio." };
  if (!payload.description) return { error: "La descripción es obligatoria." };
  if (!payload.imageUrl) return { error: "La URL de la imagen es obligatoria." };
  if (!payload.unit) return { error: "La unidad es obligatoria." };
  if (!payload.category) return { error: "La categoría es obligatoria." };
  if (!Number.isFinite(payload.stock) || payload.stock < 0 || !Number.isInteger(payload.stock)) {
    return { error: "El stock debe ser un número entero mayor o igual a 0." };
  }
  if (!Number.isFinite(payload.pricePerUnit) || payload.pricePerUnit < 0) {
    return { error: "El precio por unidad debe ser un número mayor o igual a 0." };
  }

  return { payload };
}

els.newBtn.addEventListener("click", () => openForm(null));
els.cancelBtn.addEventListener("click", closeForm);

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  els.formError.classList.add("d-none");

  const { payload, error } = readAndValidateForm();
  if (error) {
    showFormError(error);
    return;
  }

  els.submitBtn.disabled = true;
  const originalLabel = els.submitBtn.textContent;
  els.submitBtn.textContent = "Guardando...";

  try {
    if (state.editingUuid) {
      await apiUpdateProduct(state.editingUuid, payload);
      showToast(`"${payload.title}" se actualizó.`);
    } else {
      await apiCreateProduct(payload);
      showToast(`"${payload.title}" se agregó al catálogo.`);
    }
    closeForm();
    await loadProducts();
  } catch (err) {
    const message = err instanceof ApiError ? err.message : "No se pudo guardar el producto.";
    showFormError(message);
  } finally {
    els.submitBtn.disabled = false;
    els.submitBtn.textContent = originalLabel;
  }
});

// --- Inicio ---

initCartBadge();
loadProducts();
