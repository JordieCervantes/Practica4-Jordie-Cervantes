import path from "path";
import { fileURLToPath } from "url";

import express from "express";
import cors from "cors";

import productRoute from "./src/routes/product.route.js";
import cartRoute from "./src/routes/cart.route.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());

// Front-end (Practica 1 integrado con la API de Practica 3/4)
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/products", productRoute);
app.use("/api/cart", cartRoute);

// 404 para rutas de API no definidas
app.use("/api", (req, res) => {
  res.status(404).json({ status: 404, msg: "Ruta no encontrada", data: null, error: `${req.method} ${req.originalUrl} no existe` });
});

const port = process.env.PORT || 8080;
// En local "localhost" funciona igual; en hosting (Render/Railway, etc.)
// el servicio necesita escuchar en todas las interfaces (0.0.0.0) para
// recibir tráfico externo.
const host = process.env.HOST || "0.0.0.0";

app.listen(port, host, () => {
  console.log(`Server escuchando en http://${host}:${port}/`);
});
