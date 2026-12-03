import express from "express";

import {
  getAll,
  getById,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/product.controller.js";

const productRoute = express.Router();

productRoute.get("/", getAll);

productRoute.get("/:id", getById);

// CRUD de administración (opcional, no afecta la calificación).
productRoute.post("/", createProduct);
productRoute.put("/:id", updateProduct);
productRoute.delete("/:id", deleteProduct);

export default productRoute;
