import { Router } from "express";
import { Brand, Maintenance, Motorcycle } from "../models/index.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES = Maintenance.getAttributes().type.values;
const SORTABLE_FIELDS = ["date", "type", "cost"];
const MOTORCYCLE_NOT_FOUND = { error: "Moto introuvable" };
const MAINTENANCE_NOT_FOUND = { error: "Entretien introuvable" };

// Entretiens : réservés aux admins (les coûts ne sont jamais visibles du public)
router.use("/motorcycles/:id/maintenances", checkAuth, checkRole("ADMIN"));

// Seuls champs qu'un admin peut envoyer ; motorcycleId vient toujours de l'URL.
// Un champ absent devient null : PUT = remplacement complet, les champs obligatoires manquants sont refusés (422)
function maintenanceFields(body) {
    const { date = null, type = null, cost = null, notes = null } = body ?? {};
    return { date, type, cost, notes };
}

// Le type est un ENUM : une valeur inconnue ferait échouer PostgreSQL (500), on renvoie une 422 sur le champ
function checkType(type) {
    if (type !== null && !TYPES.includes(type)) {
        return { errors: { type: [`Type inconnu (valeurs possibles : ${TYPES.join(", ")})`] } };
    }
    return null;
}

// Résumé de la moto (aussi pour une moto non publiée) : la page Entretiens affiche son nom en titre
async function findMotorcycle(id) {
    if (!UUID_REGEX.test(id)) return null;
    return Motorcycle.findByPk(id, {
        attributes: ["id", "model", "year", "mileage", "status"],
        include: [{ model: Brand, attributes: ["id", "name"] }],
    });
}

// L'entretien est cherché AVEC l'id de la moto : un entretien d'une autre moto répond 404
async function findMaintenance(motorcycleId, maintenanceId) {
    if (!UUID_REGEX.test(motorcycleId) || !UUID_REGEX.test(maintenanceId)) return null;
    return Maintenance.findOne({ where: { id: maintenanceId, motorcycleId } });
}

// Historique d'une moto : filtre par type, tri, pagination, et coût total de tous ses entretiens
router.get("/motorcycles/:id/maintenances", async (req, res) => {
    const motorcycle = await findMotorcycle(req.params.id);
    if (!motorcycle) return res.status(404).json(MOTORCYCLE_NOT_FOUND);

    const { type, sort } = req.query;
    const where = { motorcycleId: motorcycle.id };
    if (type !== undefined) {
        if (!TYPES.includes(type)) return res.status(400).json({ error: "Type d'entretien inconnu" });
        where.type = type;
    }

    // Par défaut, le plus récent en premier
    let order = [["date", "DESC"]];
    if (sort) {
        // ?sort=a&sort=b donne un tableau : sans ce test, sort.startsWith ferait planter le serveur (500)
        if (typeof sort !== "string") return res.status(400).json({ error: "Tri impossible sur ce champ" });
        const key = sort.startsWith("-") ? sort.slice(1) : sort;
        if (!SORTABLE_FIELDS.includes(key)) return res.status(400).json({ error: "Tri impossible sur ce champ" });
        order = [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
    }

    const limit = Math.min(Math.max(parseInt(req.query.itemsPerPage, 10) || 10, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const { rows, count } = await Maintenance.findAndCountAll({ where, order, limit, offset: (page - 1) * limit });

    // Coût cumulé de tous les entretiens filtrés (pas seulement ceux de la page)
    const costs = await Maintenance.findAll({ where, attributes: ["cost"] });
    // Les DECIMAL arrivent en texte ("410.00") : Number() avant d'additionner, puis arrondi aux centimes
    const totalCost = Math.round(costs.reduce((sum, maintenance) => sum + Number(maintenance.cost), 0) * 100) / 100;

    res.json({ data: rows, total: count, totalCost, motorcycle });
});

router.post("/motorcycles/:id/maintenances", async (req, res) => {
    const motorcycle = await findMotorcycle(req.params.id);
    if (!motorcycle) return res.status(404).json(MOTORCYCLE_NOT_FOUND);

    const fields = maintenanceFields(req.body);
    const typeError = checkType(fields.type);
    if (typeError) return res.status(422).json(typeError);

    const maintenance = await Maintenance.create({ ...fields, motorcycleId: motorcycle.id });
    res.status(201).json(maintenance);
});

router.put("/motorcycles/:id/maintenances/:maintenanceId", async (req, res) => {
    const maintenance = await findMaintenance(req.params.id, req.params.maintenanceId);
    if (!maintenance) return res.status(404).json(MAINTENANCE_NOT_FOUND);

    const fields = maintenanceFields(req.body);
    const typeError = checkType(fields.type);
    if (typeError) return res.status(422).json(typeError);

    await maintenance.update(fields);
    res.json(maintenance);
});

router.delete("/motorcycles/:id/maintenances/:maintenanceId", async (req, res) => {
    const maintenance = await findMaintenance(req.params.id, req.params.maintenanceId);
    if (!maintenance) return res.status(404).json(MAINTENANCE_NOT_FOUND);

    await maintenance.destroy();
    res.sendStatus(204);
});

export default router;
