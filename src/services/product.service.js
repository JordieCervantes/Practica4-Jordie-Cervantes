import path from "path";
import fs from "node:fs/promises";
import { fileURLToPath } from "url";

import Product from "../models/product.js";

class ProductService {
  constructor() {}

  async _loadFile() {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    const nombreDelArchivo = "products.json";
    const fullPath = path.join(__dirname, "../data", nombreDelArchivo);

    const content = await fs.readFile(fullPath);
    const products = JSON.parse(content).map((p) =>
      Product.createFromObject(p)
    );
    return products;
  }

  async _saveFile(products) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    const nombreDelArchivo = "products.json";
    const fullPath = path.join(__dirname, "../data", nombreDelArchivo);

    // Product.toJSON() se encarga de que se guarden los nombres de campo
    // limpios (sin el prefijo "_" de las propiedades internas).
    await fs.writeFile(fullPath, JSON.stringify(products, null, 2));
  }

  async getProducts() {
    return this._loadFile();
  }

  async getProductsWithFilter(query = "") {
    let category = "";
    let title = "";

    const products = await this._loadFile();
    let result = [...products];

    if (query.includes(":")) {
      [title, category] = query.split(":");
      category = (category ?? "").trim();
      title = (title ?? "").trim();
    } else {
      title = (query ?? "").trim();
    }

    if (category !== "" && category !== "undefined") {
      result = result.filter((p) =>
        p.category.toUpperCase().includes(category.toUpperCase())
      );
    }
    if (title !== "" && title !== "undefined") {
      result = result.filter((p) =>
        p.title.toUpperCase().includes(title.toUpperCase())
      );
    }

    return result;
  }

  /**
   * Devuelve una pagina de productos, aplicando opcionalmente los mismos
   * filtros de titulo/categoria que getProductsWithFilter.
   * @returns {Promise<{data: Product[], pagination: {page:number, limit:number, total:number, totalPages:number}}>}
   */
  async getProductsPaginated({ page = 1, limit = 4, title, category } = {}) {
    let all;
    if (title !== undefined || category !== undefined) {
      all = await this.getProductsWithFilter(`${title}:${category}`);
    } else {
      all = await this.getProducts();
    }

    const total = all.length;
    const safeLimit = Math.max(1, parseInt(limit, 10) || 4);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(Math.max(1, parseInt(page, 10) || 1), totalPages);

    const start = (safePage - 1) * safeLimit;
    const data = all.slice(start, start + safeLimit);

    return {
      data,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
      },
    };
  }

  getProductById(id) {
    return new Promise(async (resolve, reject) => {
      try {
        const products = await this._loadFile();

        const product = products.find((p) => p.uuid === id);

        const foundIt = product !== undefined;

        resolve([foundIt, product]);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Crea un producto nuevo. La validación de los campos la hace el propio
   * modelo Product (sus setters lanzan ProductException ante datos inválidos).
   * @returns {Promise<Product>}
   */
  async createProduct({ title, description, imageUrl, unit, stock, pricePerUnit, category }) {
    const product = new Product(title, description, imageUrl, unit, stock, pricePerUnit, category);
    const products = await this._loadFile();
    products.push(product);
    await this._saveFile(products);
    return product;
  }

  /**
   * Reemplaza los datos de un producto existente, conservando su uuid.
   * @returns {Promise<Product|null>} null si el id no existe.
   */
  async updateProduct(id, { title, description, imageUrl, unit, stock, pricePerUnit, category }) {
    const products = await this._loadFile();
    const index = products.findIndex((p) => p.uuid === id);
    if (index < 0) {
      return null;
    }

    // El constructor valida los campos (y generaría un uuid nuevo, por eso
    // se usa createFromObject para poder fijar el uuid original).
    const updated = Product.createFromObject({
      uuid: id,
      title,
      description,
      imageUrl,
      unit,
      stock,
      pricePerUnit,
      category,
    });

    products[index] = updated;
    await this._saveFile(products);
    return updated;
  }

  /**
   * Elimina un producto del catálogo.
   * @returns {Promise<boolean>} false si el id no existe.
   */
  async deleteProduct(id) {
    const products = await this._loadFile();
    const index = products.findIndex((p) => p.uuid === id);
    if (index < 0) {
      return false;
    }

    products.splice(index, 1);
    await this._saveFile(products);
    return true;
  }

  validarIds(ids = []) {
    return new Promise(async (resolve, reject) => {
      try {
        const products = await this._loadFile();

        let idsNoEncontrados = [];
        ids.forEach((id) => {
          const exist = products.find((p) => p.uuid === id);
          if (!exist) {
            idsNoEncontrados.push(id);
          }
        });

        resolve([idsNoEncontrados.length > 0, idsNoEncontrados]);
      } catch (error) {
        reject(error);
      }
    });
  }
}

export default ProductService;
