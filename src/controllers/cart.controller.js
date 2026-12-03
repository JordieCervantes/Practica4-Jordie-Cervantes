import { request, response } from "express";
import CarritoService from "../services/carrito.service.js";
import ServerResponseDto from "../dtos/server.response.dto.js";
import CartError from "../utils/cart-error.js";

const carritoService = new CarritoService();

function getUser(req) {
  const user = req.headers["x-user"];
  return typeof user === "string" && user.trim() !== "" ? user.trim() : null;
}

function handleCartError(error, res) {
  if (error instanceof CartError) {
    res.status(error.status).json(new ServerResponseDto(error.status, error.message, null, error.message));
    return;
  }
  console.error(error);
  res.status(500).json(new ServerResponseDto(500, "Error en el servidor", null, String(error)));
}

export const getCart = async (req = request, res = response) => {
  const user = getUser(req);
  if (!user) {
    res.status(400).json(new ServerResponseDto(400, "Falta el header x-user", null, "x-user requerido"));
    return;
  }

  try {
    const carrito = await carritoService.getCarritoEnriquecido(user);
    res.status(200).json(new ServerResponseDto(200, "Operación exitosa", carrito));
  } catch (error) {
    handleCartError(error, res);
  }
};

export const addItem = async (req = request, res = response) => {
  const user = getUser(req);
  if (!user) {
    res.status(400).json(new ServerResponseDto(400, "Falta el header x-user", null, "x-user requerido"));
    return;
  }

  const { productId, quantity } = req.body ?? {};

  if (typeof productId !== "string" || productId.trim() === "") {
    res.status(400).json(new ServerResponseDto(400, "productId es requerido", null, "productId invalido"));
    return;
  }

  try {
    const { created } = await carritoService.addItem(user, productId, quantity);
    const carrito = await carritoService.getCarritoEnriquecido(user);
    res
      .status(created ? 201 : 200)
      .json(new ServerResponseDto(created ? 201 : 200, "Operación exitosa", carrito));
  } catch (error) {
    handleCartError(error, res);
  }
};

export const updateItem = async (req = request, res = response) => {
  const user = getUser(req);
  if (!user) {
    res.status(400).json(new ServerResponseDto(400, "Falta el header x-user", null, "x-user requerido"));
    return;
  }

  const { productId } = req.params;
  const { quantity } = req.body ?? {};

  try {
    const { removed } = await carritoService.updateItemQuantity(user, productId, quantity);
    if (removed) {
      res.status(204).end();
      return;
    }
    const carrito = await carritoService.getCarritoEnriquecido(user);
    res.status(200).json(new ServerResponseDto(200, "Operación exitosa", carrito));
  } catch (error) {
    handleCartError(error, res);
  }
};

export const removeItem = async (req = request, res = response) => {
  const user = getUser(req);
  if (!user) {
    res.status(400).json(new ServerResponseDto(400, "Falta el header x-user", null, "x-user requerido"));
    return;
  }

  const { productId } = req.params;

  try {
    await carritoService.removeItem(user, productId);
    res.status(204).end();
  } catch (error) {
    handleCartError(error, res);
  }
};
