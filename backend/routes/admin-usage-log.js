import { Router } from "express";
import { Brand, connection, Motorcycle, Reservation, UsageLog, User } from "../models/index.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES = UsageLog.getAttributes().type.values;
const SORTABLE_FIELDS = ["createdAt", "mileage", "fuelLevel"];

// Statut que doit avoir la réservation pour chaque type d'état des lieux, et statut qu'elle prend ensuite
const STEPS = {
    CHECKOUT: { from: "CONFIRMED", to: "ONGOING" },
    RETURN: { from: "ONGOING", to: "COMPLETED" },
};

// Erreur métier levée dans la transaction : le gestionnaire en bas du fichier la transforme en réponse
class UsageLogError extends Error {
    constructor(status, message, field) {
        super(message);
        this.status = status;
        this.field = field;
    }
}

// Seuls ces champs sont lus dans le body ; reservationId vient de l'URL et createdById du token
function usageLogFields(body) {
    const { type = null, mileage = null, fuelLevel = null, conditionNotes = null, damageReported = false } = body ?? {};
    return { type, mileage, fuelLevel, conditionNotes, damageReported };
}

// Le client : nom et email seulement (jamais le mot de passe) ; l'admin qui a fait l'état des lieux : son nom
const reservationInclude = {
    model: Reservation,
    attributes: ["id", "startDate", "endDate", "status"],
    include: [{ model: User, attributes: ["id", "firstName", "lastName", "email"] }],
};
const createdByInclude = { model: User, as: "createdBy", attributes: ["id", "firstName", "lastName"] };

router.use("/reservations/:id/usage-logs", checkAuth, checkRole("ADMIN"));
router.use("/motorcycles/:id/usage-logs", checkAuth, checkRole("ADMIN"));

// État des lieux de départ (CHECKOUT) ou de retour (RETURN) d'une réservation.
// Départ : réservation CONFIRMED → ONGOING. Retour : ONGOING → COMPLETED, kilométrage de la moto mis à jour,
// et la moto passe en MAINTENANCE si un dommage est signalé
router.post("/reservations/:id/usage-logs", async (req, res) => {
    const fields = usageLogFields(req.body);

    // ENUM et booléen vérifiés à la main : une valeur inconnue ferait échouer PostgreSQL (500)
    if (!TYPES.includes(fields.type)) {
        throw new UsageLogError(422, `Type inconnu (valeurs possibles : ${TYPES.join(", ")})`, "type");
    }
    if (typeof fields.damageReported !== "boolean") {
        throw new UsageLogError(422, "damageReported doit valoir true ou false", "damageReported");
    }
    // Le modèle ne vérifie pas que ce sont des entiers : "abc" ou 12.5 feraient échouer PostgreSQL (500).
    // null est laissé au modèle, qui répond « Ce champ est obligatoire »
    for (const field of ["mileage", "fuelLevel"]) {
        if (fields[field] !== null && !Number.isInteger(fields[field])) {
            throw new UsageLogError(422, "Doit être un nombre entier", field);
        }
    }
    if (!UUID_REGEX.test(req.params.id)) throw new UsageLogError(404, "Réservation introuvable");

    const usageLog = await connection.transaction(async (transaction) => {
        // Verrous : deux admins qui valident le même état des lieux en même temps passent l'un après l'autre
        const reservation = await Reservation.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!reservation) throw new UsageLogError(404, "Réservation introuvable");

        const step = STEPS[fields.type];
        if (reservation.status !== step.from) {
            throw new UsageLogError(409, `Un état des lieux ${fields.type} demande une réservation ${step.from} (statut actuel : ${reservation.status})`);
        }

        const motorcycle = await Motorcycle.findByPk(reservation.motorcycleId, { transaction, lock: transaction.LOCK.UPDATE });
        if (fields.type === "CHECKOUT" && motorcycle.status !== "AVAILABLE") {
            throw new UsageLogError(409, "Cette moto n'est pas disponible : impossible de la remettre au client");
        }

        // Le compteur ne recule jamais : au départ, pas moins que la moto ; au retour, pas moins qu'au départ
        let minMileage = motorcycle.mileage;
        let checkout = null;
        if (fields.type === "RETURN") {
            checkout = await UsageLog.findOne({ where: { reservationId: reservation.id, type: "CHECKOUT" }, transaction });
            // Une réservation ONGOING a toujours un départ ; sans lui, on retombe sur le kilométrage de la moto
            minMileage = checkout?.mileage ?? motorcycle.mileage;
        }
        if (fields.mileage !== null && fields.mileage < minMileage) {
            throw new UsageLogError(422, `Le kilométrage ne peut pas être inférieur à ${minMileage} km`, "mileage");
        }

        const created = await UsageLog.create(
            { ...fields, reservationId: reservation.id, createdById: req.user.id },
            { transaction },
        );

        await reservation.update({ status: step.to }, { transaction });
        if (fields.type === "RETURN") {
            await motorcycle.update(
                { mileage: fields.mileage, ...(fields.damageReported && { status: "MAINTENANCE" }) },
                { transaction },
            );
        }

        return UsageLog.findByPk(created.id, { include: [reservationInclude, createdByInclude], transaction });
    });

    res.status(201).json(usageLog);
});

// Historique des états des lieux d'une moto (toutes ses réservations) : filtres type et damageReported, tri, pagination
router.get("/motorcycles/:id/usage-logs", async (req, res) => {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) return res.status(404).json({ error: "Moto introuvable" });
    // Résumé de la moto (aussi pour une moto non publiée) : la page États des lieux affiche son nom en titre
    const motorcycle = await Motorcycle.findByPk(id, {
        attributes: ["id", "model", "year", "mileage", "status"],
        include: [{ model: Brand, attributes: ["id", "name"] }],
    });
    if (!motorcycle) return res.status(404).json({ error: "Moto introuvable" });

    const { type, damageReported, sort } = req.query;
    const where = {};
    if (type !== undefined) {
        if (!TYPES.includes(type)) return res.status(400).json({ error: "Type d'état des lieux inconnu" });
        where.type = type;
    }
    if (damageReported !== undefined) {
        if (!["true", "false"].includes(damageReported)) {
            return res.status(400).json({ error: "damageReported doit valoir true ou false" });
        }
        where.damageReported = damageReported === "true";
    }

    // Par défaut, le plus récent en premier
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

    const { rows, count } = await UsageLog.findAndCountAll({
        where,
        order,
        limit,
        offset: (page - 1) * limit,
        // La moto est reliée aux états des lieux par la réservation : on ne garde que les réservations de cette moto
        include: [{ ...reservationInclude, where: { motorcycleId: id }, required: true }, createdByInclude],
        distinct: true,
    });
    res.json({ data: rows, total: count, motorcycle });
});

// Erreurs métier → réponse HTTP ; 422 au même format que les erreurs de validation des modèles
router.use((error, req, res, next) => {
    if (!(error instanceof UsageLogError)) return next(error);
    if (error.status === 422 && error.field) {
        return res.status(422).json({ errors: { [error.field]: [error.message] } });
    }
    res.status(error.status).json({ error: error.message });
});

export default router;
