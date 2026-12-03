import { Router } from "express";

// Routeur principal, monté sur /api dans server.js.
// Chaque ressource a son propre fichier de routes, branché ici, par exemple :
//     import motorcycleRouter from "./motorcycle.js";
//     router.use("/motorcycles", motorcycleRouter);
const router = new Router();

export default router;
