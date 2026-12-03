import { Router } from "express";

// Routeur principal, monté sur /api dans server.js.
// Chaque ressource a son propre fichier de routes, branché ici, par exemple :
//     import motorcycleRouter from "./motorcycle.js";
//     router.use("/motorcycles", motorcycleRouter);
const router = new Router();

// Route de santé : permet de vérifier que l'API répond (utilisée par le front)
router.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

export default router;
