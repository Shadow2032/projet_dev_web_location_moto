import { Router } from "express";
import { Op } from "sequelize";
import { Brand, Motorcycle, Reservation } from "../models/index.js";
import { getMotorcycleAvailability } from "../services/reservation.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const CATEGORIES = Motorcycle.getAttributes().category.values;
const SORTABLE_FIELDS = ["model", "year", "dailyPrice", "engineCc", "horsepower"];
const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "ONGOING"];
const NOT_FOUND = { error: "Moto introuvable" };

// Champs visibles par le public : ni isPublished, ni dates techniques (les coûts d'entretien sont dans une autre table)
const PUBLIC_ATTRIBUTES = [
    "id", "model", "year", "engineCc", "horsepower", "category", "dailyPrice",
    "depositAmount", "imageUrl", "description", "status", "mileage",
];
const brandInclude = { model: Brand, attributes: ["id", "name", "country"] };

class BadRequest extends Error {}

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
        ];
    }
    if (from !== undefined || to !== undefined) {
        if (!DATE_REGEX.test(from ?? "") || !DATE_REGEX.test(to ?? "") || to <= from) {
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
    const offset = page * limit;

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

export default router;
