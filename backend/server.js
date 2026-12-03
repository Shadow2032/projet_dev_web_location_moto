import express from "express";
import apiRouter from "./routes/api.js";

const app = express();

// Lecture des corps de requête au format JSON (req.body)
app.use(express.json());

// Toutes les routes de l'API sont préfixées par /api
app.use("/api", apiRouter);

app.listen(3000, () => console.log("Serveur démarré sur http://localhost:3000"));
