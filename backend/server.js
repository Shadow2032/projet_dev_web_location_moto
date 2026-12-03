import express from "express";
import cors from "cors";
import apiRouter from "./routes/api.js";
import notFound from "./middlewares/not-found.js";
import errorHandler from "./middlewares/error-handler.js";

const app = express();

// Lecture des corps de requête au format JSON (req.body)
app.use(express.json());

// Seul le front a le droit d'appeler l'API depuis un navigateur.
// (Le cours utilise cors() sans option, ce qui autorise n'importe quel site.)
app.use(cors({ origin: process.env.CLIENT_URL ?? "http://localhost:5173" }));

// Toutes les routes de l'API sont préfixées par /api
app.use("/api", apiRouter);

// L'ordre compte : 404 après toutes les routes, gestion des erreurs en tout dernier
app.use(notFound);
app.use(errorHandler);

app.listen(3000, () => console.log("Serveur démarré sur http://localhost:3000"));
