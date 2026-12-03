import { request, response } from "express";
import ProductService from "../services/product.service.js";
import ServerResponseDto from "../dtos/server.response.dto.js";

const productService = new ProductService();

export const getAll = async (req = request, res = response) => {
  const { title, category, page, limit } = req.query;

  try {
    const { data, pagination } = await productService.getProductsPaginated({
      page,
      limit,
      title,
      category,
    });

    const serverResponse = new ServerResponseDto(200, "Operación exitosa", data);
    serverResponse.pagination = pagination;
    res.status(200).json(serverResponse);
  } catch (error) {
    console.error(error);
    res.status(500).json(new ServerResponseDto(500, "Error en el servidor", null, String(error)));
  }
};

export const getById = async (req = request, res = response) => {
  const { id } = req.params;

  try {
    const [encontrado, producto] = await productService.getProductById(id);

    let respuesta = new ServerResponseDto();
    if (encontrado) {
      respuesta.status = 200;
      respuesta.msg = "Operación exitosa";
      respuesta.data = producto;
    } else {
      respuesta.status = 404;
      respuesta.msg = "No se encontró el producto";
      respuesta.error = `No existe un producto con el id ${id}`;
    }

    res.status(respuesta.status).json(respuesta);
  } catch (error) {
    res.status(500).json(new ServerResponseDto(500, "Error en el servidor", null, String(error)));
  }
};

/**
 * Maneja un error lanzado por el modelo Product. ProductException es un
 * objeto plano (no extiende Error) con la propiedad errorMessage, así que
 * se detecta por "duck typing".
 */
function handleProductError(error, res) {
  if (error && typeof error.errorMessage === "string") {
    res.status(400).json(new ServerResponseDto(400, error.errorMessage, null, error.errorMessage));
    return;
  }
  console.error(error);
  res.status(500).json(new ServerResponseDto(500, "Error en el servidor", null, String(error)));
}

// --- CRUD de administración (opcional, no afecta la calificación) ---

export const createProduct = async (req = request, res = response) => {
  const { title, description, imageUrl, unit, stock, pricePerUnit, category } = req.body ?? {};

  try {
    const product = await productService.createProduct({
      title,
      description,
      imageUrl,
      unit,
      stock,
      pricePerUnit,
      category,
    });
    res.status(201).json(new ServerResponseDto(201, "Producto creado", product));
  } catch (error) {
    handleProductError(error, res);
  }
};

export const updateProduct = async (req = request, res = response) => {
  const { id } = req.params;
  const { title, description, imageUrl, unit, stock, pricePerUnit, category } = req.body ?? {};

  try {
    const updated = await productService.updateProduct(id, {
      title,
      description,
      imageUrl,
      unit,
      stock,
      pricePerUnit,
      category,
    });
    if (!updated) {
      res
        .status(404)
        .json(new ServerResponseDto(404, "No se encontró el producto", null, `No existe un producto con el id ${id}`));
      return;
    }
    res.status(200).json(new ServerResponseDto(200, "Producto actualizado", updated));
  } catch (error) {
    handleProductError(error, res);
  }
};

export const deleteProduct = async (req = request, res = response) => {
  const { id } = req.params;

  try {
    const deleted = await productService.deleteProduct(id);
    if (!deleted) {
      res
        .status(404)
        .json(new ServerResponseDto(404, "No se encontró el producto", null, `No existe un producto con el id ${id}`));
      return;
    }
    res.status(204).end();
  } catch (error) {
    handleProductError(error, res);
  }
};
