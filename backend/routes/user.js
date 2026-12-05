import { Router } from "express";
import { Op } from "sequelize";
import User from "../models/user.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

// Inscription : seuls ces champs sont lus dans le body ; role n'en fait pas partie, il vaut donc USER (valeur par défaut)
router.post("", async (req, res) => {
    const { email, password, firstName, lastName, licenseNumber, licenseDate } = req.body ?? {};
    const user = await User.create({ email, password, firstName, lastName, licenseNumber, licenseDate });
    res.status(201).json(user);
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES = User.getAttributes().role.values;
const SORTABLE_FIELDS = ["lastName", "firstName", "email", "role", "createdAt"];

// Liste des utilisateurs : ADMIN uniquement. Le mot de passe est exclu par le defaultScope du modèle.
// Seuls les filtres prévus sont lus dans l'URL : role et search (nom, prénom ou email)
router.get("", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const { role, search, sort } = req.query;
    const where = {};

    if (role !== undefined) {
        if (!ROLES.includes(role)) return res.status(400).json({ error: "Rôle inconnu" });
        where.role = role;
    }
    if (search !== undefined) {
        if (typeof search !== "string") return res.status(400).json({ error: "Recherche invalide" });
        // % et _ sont des jokers en SQL : on les neutralise pour chercher le texte tel quel
        const text = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
        where[Op.or] = [
            { firstName: { [Op.iLike]: text } },
            { lastName: { [Op.iLike]: text } },
            { email: { [Op.iLike]: text } },
        ];
    }

    // Par défaut : ordre alphabétique des noms
    let order = [["lastName", "ASC"], ["firstName", "ASC"]];
    if (sort) {
        const key = sort.startsWith("-") ? sort.slice(1) : sort;
        if (!SORTABLE_FIELDS.includes(key)) return res.status(400).json({ error: "Tri impossible sur ce champ" });
        order = [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
    }

    const limit = Math.min(Math.max(parseInt(req.query.itemsPerPage, 10) || 10, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const { rows } = await User.findAndCountAll({ where, order, limit, offset: (page - 1) * limit });
    res.json({ data: rows, total: rows.length });
});

// Profil : un USER ne lit que le sien, un ADMIN lit tout le monde.
// Profil d'un autre : 404 (et non 403) pour ne pas révéler qu'il existe
router.get("/:id", checkAuth, async (req, res) => {
    const { id } = req.params;
    const notFound = () => res.status(404).json({ error: "Utilisateur introuvable" });

    if (req.user.role !== "ADMIN" && id !== req.user.id) return notFound();
    // Un id mal formé ferait planter PostgreSQL (500)
    if (!UUID_REGEX.test(id)) return notFound();

    const user = await User.findByPk(id);
    if (!user) return notFound();
    res.json(user);
});

export default router;
