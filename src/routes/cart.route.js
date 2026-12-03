import express from "express";

import { getCart, addItem, updateItem, removeItem } from "../controllers/cart.controller.js";

const cartRoute = express.Router();

cartRoute.get("/", getCart);
cartRoute.post("/items", addItem);
cartRoute.patch("/items/:productId", updateItem);
cartRoute.delete("/items/:productId", removeItem);

export default cartRoute;
