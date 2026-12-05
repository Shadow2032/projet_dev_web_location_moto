import { Router } from "express";
import userRouter from "./user.js";
import securityRouter from "./security.js";
import brandRouter from "./brand.js";
import reservationRouter from "./reservation.js";
import motorcycleRouter from "./motorcycle.js";
import adminMotorcycleRouter from "./admin-motorcycle.js";
import adminMaintenanceRouter from "./admin-maintenance.js";
import adminReservationRouter from "./admin-reservation.js";
import adminUsageLogRouter from "./admin-usage-log.js";
import adminStatsRouter from "./admin-stats.js";

// Routeur principal, monté sur /api dans server.js.
// Chaque ressource a son propre fichier de routes, branché ici, par exemple :
//     import motorcycleRouter from "./motorcycle.js";
//     router.use("/motorcycles", motorcycleRouter);
const router = new Router();

// Route de santé : permet de vérifier que l'API répond (utilisée par le front)
router.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

router.use("/users", userRouter);
router.use("/security", securityRouter);
router.use("/brands", brandRouter);
router.use("/reservations", reservationRouter);
router.use("/motorcycles", motorcycleRouter);
// Routes admin : chaque partie branche son propre fichier sur /admin
router.use("/admin", adminMotorcycleRouter);
router.use("/admin", adminMaintenanceRouter);
router.use("/admin", adminReservationRouter);
router.use("/admin", adminUsageLogRouter);
router.use("/admin", adminStatsRouter);

export default router;
