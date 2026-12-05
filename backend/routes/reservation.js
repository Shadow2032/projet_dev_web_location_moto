import { Router } from "express";
import checkAuth from "../middlewares/check-auth.js";
import {
    ReservationError,
    cancelUserReservation,
    createReservation,
    getUserReservation,
    listUserReservations,
} from "../services/reservation.js";

const router = new Router();

// Toutes les routes des réservations demandent d'être connecté
router.use(checkAuth);

// Uniquement les réservations de l'utilisateur connecté ; seuls ces 4 paramètres sont lus dans l'URL
router.get("", async (req, res) => {
    const { status, page, itemsPerPage, sort } = req.query;
    res.json(await listUserReservations(req.user.id, { status, page, itemsPerPage, sort }));
});

// Le client n'envoie que la moto et les dates : prix, statut et userId sont fixés par le serveur
router.post("", async (req, res) => {
    const { motorcycleId, startDate, endDate } = req.body ?? {};
    const reservation = await createReservation(req.user, { motorcycleId, startDate, endDate });
    res.status(201).json(reservation);
});

// Réservation d'un autre client : 404 (le service filtre sur userId)
router.get("/:id", async (req, res) => {
    const reservation = await getUserReservation(req.user.id, req.params.id);
    if (!reservation) return res.status(404).json({ error: "Réservation introuvable" });
    res.json(reservation);
});

router.patch("/:id/cancel", async (req, res) => {
    res.json(await cancelUserReservation(req.user.id, req.params.id));
});

// Erreurs métier du service → réponse HTTP ; 422 au même format que les erreurs de validation (détail par champ)
router.use((error, req, res, next) => {
    if (!(error instanceof ReservationError)) return next(error);
    if (error.status === 422 && error.field) {
        return res.status(422).json({ errors: { [error.field]: [error.message] } });
    }
    res.status(error.status).json({ error: error.message });
});

export default router;
