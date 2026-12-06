import { Router } from "express";
import { Op, Sequelize } from "sequelize";
import { Brand, Motorcycle, Reservation } from "../models/index.js";
import { getMotorcycleAvailability } from "../services/reservation.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORIES = Motorcycle.getAttributes().category.values;
const STATUSES = Motorcycle.getAttributes().status.values;
const SORTABLE_FIELDS = ["model", "year", "dailyPrice", "engineCc", "horsepower"];
const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "ONGOING"];
const NOT_FOUND = { error: "Moto introuvable" };

// Champs visibles par le public : ni isPublished, ni dates techniques (les coûts d'entretien sont dans une autre table)
const PUBLIC_ATTRIBUTES = [
    "id", "model", "year", "engineCc", "horsepower", "category", "dailyPrice",
    "depositAmount", "imageUrl", "images", "description", "status", "mileage",
];
const brandInclude = { model: Brand, attributes: ["id", "name", "country"] };

// Marque + modèle collés (« Ducati Monster+ »), comme à l'écran : sans ça, « Ducati M » ne trouvait rien,
// car le texte n'est ni dans la marque seule ni dans le modèle seul
const fullName = Sequelize.fn("concat", Sequelize.col("Brand.name"), " ", Sequelize.col("Motorcycle.model"));

class BadRequest extends Error {}

// Format AAAA-MM-JJ ET date qui existe : "2027-02-30" passe la regex mais ferait planter PostgreSQL (500).
// new Date décale une date impossible (30 février → 2 mars) : on vérifie qu'on retombe sur la même chaîne
function isValidDate(value) {
    if (typeof value !== "string" || !DATE_REGEX.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readNumber(value, label) {
    const number = Number(value);
    if (value === "" || !Number.isFinite(number) || number < 0) throw new BadRequest(`${label} invalide`);
    return number;
}

// Construit le where à partir des seuls filtres prévus : tout autre paramètre de l'URL est ignoré
async function buildWhere({ brand, category, minPrice, maxPrice, search, available_from: from, available_to: to }) {
    // Le catalogue public ne montre jamais une moto non publiée
    const where = { isPublished: true };

    if (brand !== undefined) {
        if (!UUID_REGEX.test(brand)) throw new BadRequest("Marque invalide");
        where.brandId = brand;
    }
    if (category !== undefined) {
        if (!CATEGORIES.includes(category)) throw new BadRequest("Catégorie inconnue");
        where.category = category;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
        where.dailyPrice = {};
        if (minPrice !== undefined) where.dailyPrice[Op.gte] = readNumber(minPrice, "Prix minimum");
        if (maxPrice !== undefined) where.dailyPrice[Op.lte] = readNumber(maxPrice, "Prix maximum");
    }
    if (search !== undefined) {
        if (typeof search !== "string") throw new BadRequest("Recherche invalide");
        // % et _ sont des jokers en SQL : on les neutralise pour chercher le texte tel quel
        const text = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
        where[Op.or] = [
            { model: { [Op.iLike]: text } },
            { "$Brand.name$": { [Op.iLike]: text } },
            Sequelize.where(fullName, Op.iLike, text),
        ];
    }
    if (from !== undefined || to !== undefined) {
        if (!isValidDate(from) || !isValidDate(to) || to <= from) {
            throw new BadRequest("Dates de disponibilité invalides (available_from et available_to, AAAA-MM-JJ)");
        }
        // Motos déjà réservées sur une partie de la période (même règle de chevauchement que les réservations)
        const busy = await Reservation.findAll({
            where: { status: ACTIVE_STATUSES, startDate: { [Op.lt]: to }, endDate: { [Op.gt]: from } },
            attributes: ["motorcycleId"],
        });
        where.status = "AVAILABLE";
        // Liste vide : Sequelize écrirait NOT IN (NULL), qui exclurait toutes les motos
        if (busy.length > 0) where.id = { [Op.notIn]: busy.map((r) => r.motorcycleId) };
    }
    return where;
}

function buildOrder(sort) {
    if (!sort) return [["model", "ASC"]];
    // ?sort=a&sort=b donne un tableau : sans ce test, sort.startsWith ferait planter le serveur (500)
    if (typeof sort !== "string") throw new BadRequest("Tri impossible sur ce champ");
    const key = sort.startsWith("-") ? sort.slice(1) : sort;
    if (!SORTABLE_FIELDS.includes(key)) throw new BadRequest("Tri impossible sur ce champ");
    return [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
}

// Catalogue : filtres, recherche, tri et pagination comme le cours (page, itemsPerPage, sort), réponse { data, total }
router.get("", async (req, res) => {
    let where, order;
    try {
        where = await buildWhere(req.query);
        order = buildOrder(req.query.sort);
    } catch (error) {
        if (error instanceof BadRequest) return res.status(400).json({ error: error.message });
        throw error;
    }

    const limit = Math.min(Math.max(parseInt(req.query.itemsPerPage, 10) || 12, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    // page 1 = les premières motos
    const offset = (page - 1) * limit;

    const { rows, count } = await Motorcycle.findAndCountAll({
        where, order, limit, offset, attributes: PUBLIC_ATTRIBUTES, include: [brandInclude],
    });
    res.json({ data: rows, total: count });
});

// Fiche d'une moto : une moto non publiée renvoie 404, comme si elle n'existait pas
router.get("/:id", async (req, res) => {
    if (!UUID_REGEX.test(req.params.id)) return res.status(404).json(NOT_FOUND);
    const motorcycle = await Motorcycle.findOne({
        where: { id: req.params.id, isPublished: true },
        attributes: PUBLIC_ATTRIBUTES,
        include: [brandInclude],
    });
    if (!motorcycle) return res.status(404).json(NOT_FOUND);
    res.json(motorcycle);
});

// Dates déjà prises, pour le calendrier de la fiche : uniquement des dates, aucune info sur les clients (service d'Ethan)
router.get("/:id/availability", async (req, res) => {
    const ranges = await getMotorcycleAvailability(req.params.id);
    if (!ranges) return res.status(404).json(NOT_FOUND);
    res.json(ranges);
});

// ============================== Administration ==============================

// Seuls champs qu'un admin peut envoyer : le statut a sa propre route (PATCH /:id/status), id et dates ne sont jamais lus.
// Un champ absent devient null : PUT = remplacement complet, les champs obligatoires manquants sont refusés (422)
function motorcycleFields(body) {
    const {
        brandId = null, model = null, year = null, engineCc = null, horsepower = null, category = null,
        dailyPrice = null, depositAmount = null, imageUrl = null, description = null, mileage = null, isPublished = null,
    } = body ?? {};
    return { brandId, model, year, engineCc, horsepower, category, dailyPrice, depositAmount, imageUrl, description, mileage, isPublished };
}

// Vérifications que Sequelize ne fait pas : une marque inexistante ou une catégorie inconnue feraient
// échouer PostgreSQL (500). On renvoie une 422 au même format que les erreurs de validation
async function checkFields({ brandId, category }) {
    const errors = {};
    if (brandId === null) errors.brandId = ["Ce champ est obligatoire"];
    else if (typeof brandId !== "string" || !UUID_REGEX.test(brandId) || !(await Brand.findByPk(brandId))) {
        errors.brandId = ["Marque introuvable"];
    }
    if (category !== null && !CATEGORIES.includes(category)) {
        errors.category = [`Catégorie inconnue (valeurs possibles : ${CATEGORIES.join(", ")})`];
    }
    return Object.keys(errors).length > 0 ? { errors } : null;
}

// L'admin voit aussi les motos non publiées : pas de filtre isPublished ici
async function findMotorcycle(id) {
    if (!UUID_REGEX.test(id)) return null;
    return Motorcycle.findByPk(id, { include: [brandInclude] });
}

// Création : une moto neuve démarre à 0 km et non publiée si l'admin ne précise rien
router.post("", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const fields = motorcycleFields({ mileage: 0, isPublished: false, ...req.body });
    const fieldErrors = await checkFields(fields);
    if (fieldErrors) return res.status(422).json(fieldErrors);

    const motorcycle = await Motorcycle.create(fields);
    res.status(201).json(await findMotorcycle(motorcycle.id));
});

router.put("/:id", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const motorcycle = await findMotorcycle(req.params.id);
    if (!motorcycle) return res.status(404).json(NOT_FOUND);

    const fields = motorcycleFields(req.body);
    const fieldErrors = await checkFields(fields);
    if (fieldErrors) return res.status(422).json(fieldErrors);

    await motorcycle.update(fields);
    res.json(await findMotorcycle(motorcycle.id));
});

// Mise en maintenance, retour en service ou retrait de la location
router.patch("/:id/status", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const motorcycle = await findMotorcycle(req.params.id);
    if (!motorcycle) return res.status(404).json(NOT_FOUND);

    const { status } = req.body ?? {};
    if (!STATUSES.includes(status)) {
        return res.status(422).json({ errors: { status: [`Statut inconnu (valeurs possibles : ${STATUSES.join(", ")})`] } });
    }
    await motorcycle.update({ status });
    res.json(motorcycle);
});

// Une moto déjà louée garde son historique (RESTRICT en base) : on conseille de la retirer plutôt que de la supprimer
router.delete("/:id", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const motorcycle = await findMotorcycle(req.params.id);
    if (!motorcycle) return res.status(404).json(NOT_FOUND);

    const reservations = await Reservation.count({ where: { motorcycleId: motorcycle.id } });
    if (reservations > 0) {
        return res.status(409).json({
            error: `Impossible de supprimer cette moto : ${reservations} réservation(s) y sont rattachées. Passez-la plutôt en statut RETIRED`,
        });
    }

    await motorcycle.destroy();
    res.sendStatus(204);
});

export default router;
