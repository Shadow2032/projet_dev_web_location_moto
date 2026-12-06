import { Router } from "express";
import { Op } from "sequelize";
import { Brand, Motorcycle, Reservation, User } from "../models/index.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";
import { ReservationError, changeReservationStatus } from "../services/reservation.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = Reservation.getAttributes().status.values;
const SORTABLE_FIELDS = ["startDate", "endDate", "createdAt", "totalPrice", "status"];

// Le client : uniquement ce dont l'admin a besoin (jamais le mot de passe, liste explicite)
const userInclude = { model: User, attributes: ["id", "firstName", "lastName", "email", "licenseDate"] };
// La moto avec son kilométrage et son statut : utiles pour les états des lieux (partie B)
const motorcycleInclude = {
    model: Motorcycle,
    attributes: ["id", "model", "year", "engineCc", "dailyPrice", "depositAmount", "mileage", "status"],
    include: [{ model: Brand, attributes: ["id", "name"] }],
};

// Toutes les routes /reservations de ce fichier sont réservées aux admins
router.use("/reservations", checkAuth, checkRole("ADMIN"));

// Liste admin : toutes les réservations, de tous les clients. Seuls les filtres prévus sont lus dans l'URL.
// status accepte plusieurs valeurs séparées par des virgules (ex. status=CONFIRMED,ONGOING)
router.get("/reservations", async (req, res) => {
    const { status, userId, motorcycleId, search, sort } = req.query;
    const where = {};

    if (status !== undefined) {
        const statuses = String(status).split(",");
        if (statuses.some((value) => !STATUSES.includes(value))) {
            return res.status(400).json({ error: "Statut de réservation inconnu" });
        }
        where.status = statuses;
    }
    if (userId !== undefined) {
        if (!UUID_REGEX.test(userId)) return res.status(400).json({ error: "Client invalide" });
        where.userId = userId;
    }
    if (motorcycleId !== undefined) {
        if (!UUID_REGEX.test(motorcycleId)) return res.status(400).json({ error: "Moto invalide" });
        where.motorcycleId = motorcycleId;
    }
    if (search !== undefined) {
        if (typeof search !== "string") return res.status(400).json({ error: "Recherche invalide" });
        // Recherche sur le client (nom, prénom, email) ou la moto ; % et _ neutralisés
        const text = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
        where[Op.or] = [
            { "$User.firstName$": { [Op.iLike]: text } },
            { "$User.lastName$": { [Op.iLike]: text } },
            { "$User.email$": { [Op.iLike]: text } },
            { "$Motorcycle.model$": { [Op.iLike]: text } },
        ];
    }

    // Par défaut, les dernières réservations en premier
    let order = [["createdAt", "DESC"]];
    if (sort) {
        // ?sort=a&sort=b donne un tableau : sans ce test, sort.startsWith ferait planter le serveur (500)
        if (typeof sort !== "string") return res.status(400).json({ error: "Tri impossible sur ce champ" });
        const key = sort.startsWith("-") ? sort.slice(1) : sort;
        if (!SORTABLE_FIELDS.includes(key)) return res.status(400).json({ error: "Tri impossible sur ce champ" });
        order = [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
    }

    const limit = Math.min(Math.max(parseInt(req.query.itemsPerPage, 10) || 10, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const { rows, count } = await Reservation.findAndCountAll({
        where,
        order,
        limit,
        offset: (page - 1) * limit,
        include: [userInclude, motorcycleInclude],
        // distinct : compte les réservations, pas les lignes produites par les jointures
        distinct: true,
    });
    res.json({ data: rows, total: count });
});

// Validation par l'admin : confirmer ou refuser une demande, annuler une réservation confirmée.
// Seul status est lu dans le body ; les règles sont dans le service (transaction + verrou)
router.patch("/reservations/:id/status", async (req, res) => {
    const { status } = req.body ?? {};
    res.json(await changeReservationStatus(req.params.id, status));
});

// Erreurs métier du service → réponse HTTP ; 422 au même format que les erreurs de validation
router.use((error, req, res, next) => {
    if (!(error instanceof ReservationError)) return next(error);
    if (error.status === 422 && error.field) {
        return res.status(422).json({ errors: { [error.field]: [error.message] } });
    }
    res.status(error.status).json({ error: error.message });
});

export default router;
