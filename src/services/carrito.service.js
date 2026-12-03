import path from "path";
import fs from "node:fs/promises";
import { fileURLToPath } from "url";

import Carrito from "../models/carrito.js";
import ProductService from "./product.service.js";
import CartError from "../utils/cart-error.js";

const productService = new ProductService();

class CarritoService {
  constructor() {}

  async _loadFile() {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    const nombreDelArchivo = "carrito.json";
    const fullPath = path.join(__dirname, "../data", nombreDelArchivo);

    const content = await fs.readFile(fullPath);
    const carritos = JSON.parse(content).map((p) => Carrito.createFromObject(p));
    return carritos;
  }

  async _saveFile(data) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    const nombreDelArchivo = "carrito.json";
    const fullPath = path.join(__dirname, "../data", nombreDelArchivo);

    const plain = data.map((c) => ({ user: c.user, items: c.items }));
    await fs.writeFile(fullPath, JSON.stringify(plain, null, 2));
  }

  async _getOrCreateCarrito(db, user) {
    let carrito = db.find((c) => c.user === user);
    if (!carrito) {
      carrito = new Carrito(user, []);
      db.push(carrito);
    }
    return carrito;
  }

  /**
   * Carrito "crudo" (solo productId/quantity, sin enriquecer con datos
   * del producto). Se usa internamente por las mutaciones.
   */
  async _getRawCarrito(user) {
    const db = await this._loadFile();
    const carrito = db.find((c) => c.user === user);
    return carrito ? carrito.items : [];
  }

  _assertValidQuantity(quantity) {
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 0
    ) {
      throw new CartError(400, "quantity debe ser un entero mayor o igual a 0");
    }
  }

  /**
   * Agrega un producto al carrito (o incrementa su cantidad si ya existe).
   * Valida existencia del producto y stock disponible.
   * @returns {Promise<{created: boolean}>}
   */
  async addItem(user, productId, quantity) {
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
      throw new CartError(400, "quantity debe ser un entero mayor a 0");
    }

    const [existeProducto, producto] = await productService.getProductById(productId);
    if (!existeProducto) {
      throw new CartError(404, `No existe un producto con el id ${productId}`);
    }

    const db = await this._loadFile();
    const carrito = await this._getOrCreateCarrito(db, user);

    const entry = carrito.items.find((it) => it.productId === productId);
    const cantidadFinal = (entry ? entry.quantity : 0) + quantity;

    if (cantidadFinal > producto.stock) {
      throw new CartError(
        409,
        `Stock insuficiente para "${producto.title}" (disponible: ${producto.stock})`
      );
    }

    const created = !entry;
    if (entry) {
      entry.quantity = cantidadFinal;
    } else {
      carrito.items.push({ productId, quantity: cantidadFinal });
    }

    await this._saveFile(db);
    return { created };
  }

  /**
   * Cambia la cantidad de una entrada existente. quantity=0 elimina la entrada.
   */
  async updateItemQuantity(user, productId, quantity) {
    this._assertValidQuantity(quantity);

    const db = await this._loadFile();
    const carrito = await this._getOrCreateCarrito(db, user);

    const index = carrito.items.findIndex((it) => it.productId === productId);
    if (index < 0) {
      throw new CartError(404, `El producto ${productId} no esta en el carrito`);
    }

    if (quantity === 0) {
      carrito.items.splice(index, 1);
      await this._saveFile(db);
      return { removed: true };
    }

    const [existeProducto, producto] = await productService.getProductById(productId);
    if (!existeProducto) {
      throw new CartError(404, `No existe un producto con el id ${productId}`);
    }
    if (quantity > producto.stock) {
      throw new CartError(
        409,
        `Stock insuficiente para "${producto.title}" (disponible: ${producto.stock})`
      );
    }

    carrito.items[index].quantity = quantity;
    await this._saveFile(db);
    return { removed: false };
  }

  async removeItem(user, productId) {
    const db = await this._loadFile();
    const carrito = await this._getOrCreateCarrito(db, user);

    const index = carrito.items.findIndex((it) => it.productId === productId);
    if (index < 0) {
      throw new CartError(404, `El producto ${productId} no esta en el carrito`);
    }

    carrito.items.splice(index, 1);
    await this._saveFile(db);
  }

  /**
   * Carrito enriquecido con datos del producto (title, imageUrl, pricePerUnit),
   * subtotal por entrada y total general. Esta es la forma que consume el front-end.
   */
  async getCarritoEnriquecido(user) {
    const items = await this._getRawCarrito(user);
    const productos = await productService.getProducts();

    const enrichedItems = [];
    let total = 0;
    let totalItems = 0;

    for (const item of items) {
      const producto = productos.find((p) => p.uuid === item.productId);
      if (!producto) {
        // Producto fue eliminado del catalogo despues de agregarse al carrito.
        continue;
      }
      const subtotal = Number((producto.pricePerUnit * item.quantity).toFixed(2));
      total += subtotal;
      totalItems += item.quantity;

      enrichedItems.push({
        productId: producto.uuid,
        title: producto.title,
        imageUrl: producto.imageUrl,
        pricePerUnit: producto.pricePerUnit,
        unit: producto.unit,
        quantity: item.quantity,
        subtotal: Number(subtotal.toFixed(2)),
      });
    }

    return {
      user,
      items: enrichedItems,
      totalItems,
      total: Number(total.toFixed(2)),
    };
  }
}

export default CarritoService;
