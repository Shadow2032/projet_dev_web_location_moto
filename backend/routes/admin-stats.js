import { Router } from "express";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";
import { ReservationError } from "../services/reservation.js";
import { getStats } from "../services/stats.js";

const router = new Router();

// Statistiques du dashboard : ADMIN uniquement (chiffre d'affaires, taux d'occupation, motos les plus louées).
// Seul le paramètre months est lu dans l'URL
router.get("/stats", checkAuth, checkRole("ADMIN"), async (req, res) => {
    res.json(await getStats({ months: req.query.months }));
});

router.use((error, req, res, next) => {
    if (!(error instanceof ReservationError)) return next(error);
    res.status(error.status).json({ error: error.message });
});

export default router;
