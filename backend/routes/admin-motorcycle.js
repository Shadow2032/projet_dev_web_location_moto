import { Router } from "express";
import { Op, Sequelize } from "sequelize";
import { Brand, Motorcycle } from "../models/index.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

// Marque + modèle collés (« Ducati Monster+ »), comme à l'écran : sans ça, « Ducati M » ne trouvait rien,
// car le texte n'est ni dans la marque seule ni dans le modèle seul
const fullName = Sequelize.fn("concat", Sequelize.col("Brand.name"), " ", Sequelize.col("Motorcycle.model"));

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = Motorcycle.getAttributes().status.values;
const SORTABLE_FIELDS = ["model", "year", "dailyPrice", "mileage", "status", "createdAt"];
const brandInclude = { model: Brand, attributes: ["id", "name"] };

// Toutes les routes de ce fichier sont réservées aux admins
router.use("/motorcycles", checkAuth, checkRole("ADMIN"));

// Liste admin : toutes les motos, publiées ou non (le catalogue public, lui, cache les non publiées).
// Comme le catalogue, seuls les filtres prévus sont lus dans l'URL
router.get("/motorcycles", async (req, res) => {
    const { status, isPublished, brand, search, sort } = req.query;
    const where = {};

    if (status !== undefined) {
        if (!STATUSES.includes(status)) return res.status(400).json({ error: "Statut inconnu" });
        where.status = status;
    }
    if (isPublished !== undefined) {
        if (!["true", "false"].includes(isPublished)) return res.status(400).json({ error: "isPublished doit valoir true ou false" });
        where.isPublished = isPublished === "true";
    }
    if (brand !== undefined) {
        if (!UUID_REGEX.test(brand)) return res.status(400).json({ error: "Marque invalide" });
        where.brandId = brand;
    }
    if (search !== undefined) {
        if (typeof search !== "string") return res.status(400).json({ error: "Recherche invalide" });
        // % et _ sont des jokers en SQL : on les neutralise pour chercher le texte tel quel
        const text = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
        where[Op.or] = [
            { model: { [Op.iLike]: text } },
            { "$Brand.name$": { [Op.iLike]: text } },
            Sequelize.where(fullName, Op.iLike, text),
        ];
    }

    // Par défaut, les dernières motos ajoutées en premier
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

    const { rows, count } = await Motorcycle.findAndCountAll({
        where, order, limit, offset: (page - 1) * limit, include: [brandInclude],
    });
    res.json({ data: rows, total: count });
});

export default router;
