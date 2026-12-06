import { Router } from "express";
import { Op } from "sequelize";
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

// Le mot de passe doit être un texte : bcrypt planterait (500) sur un nombre.
// Les autres types (vide, booléen…) sont refusés en 422 par la validation du modèle
const PASSWORD_TYPE_ERROR = { errors: { password: ["Le mot de passe doit être un texte"] } };

// Inscription : seuls ces champs sont lus dans le body ; role n'en fait pas partie, il vaut donc USER (valeur par défaut)
router.post("", async (req, res) => {
    const { password, firstName, lastName, licenseNumber, licenseDate } = req.body ?? {};
    // Email en minuscules : sinon « Bob@x.fr » et « bob@x.fr » feraient deux comptes différents
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : req.body?.email;
    if (password !== undefined && password !== null && typeof password !== "string") {
        return res.status(422).json(PASSWORD_TYPE_ERROR);
    }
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
        // ?sort=a&sort=b donne un tableau : sans ce test, sort.startsWith ferait planter le serveur (500)
        if (typeof sort !== "string") return res.status(400).json({ error: "Tri impossible sur ce champ" });
        const key = sort.startsWith("-") ? sort.slice(1) : sort;
        if (!SORTABLE_FIELDS.includes(key)) return res.status(400).json({ error: "Tri impossible sur ce champ" });
        order = [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
    }

    const limit = Math.min(Math.max(parseInt(req.query.itemsPerPage, 10) || 10, 1), 50);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    // count : nombre total de résultats pour ces filtres (rows ne contient que la page demandée)
    const { rows, count } = await User.findAndCountAll({ where, order, limit, offset: (page - 1) * limit });
    res.json({ data: rows, total: count });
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

// Champs qu'un utilisateur peut modifier sur son profil : ni email (identifiant de connexion), ni rôle
const PROFILE_FIELDS = ["firstName", "lastName", "licenseNumber", "licenseDate", "password"];

// Modification de son propre profil (PATCH : seuls les champs envoyés changent).
// Même un ADMIN ne modifie que le sien ici ; le profil d'un autre répond 404, comme pour la lecture
router.patch("/:id", checkAuth, async (req, res) => {
    const { id } = req.params;
    if (id !== req.user.id) return res.status(404).json({ error: "Utilisateur introuvable" });

    const changes = {};
    for (const field of PROFILE_FIELDS) {
        if (req.body?.[field] !== undefined) changes[field] = req.body[field];
    }
    // Permis facultatif : un champ vidé dans le formulaire devient null (une date vide ferait échouer PostgreSQL)
    for (const field of ["licenseNumber", "licenseDate"]) {
        if (changes[field] === "") changes[field] = null;
    }
    if (changes.password !== undefined && typeof changes.password !== "string") {
        return res.status(422).json(PASSWORD_TYPE_ERROR);
    }

    // withPassword : on a besoin du hash pour vérifier l'ancien mot de passe ; il n'est jamais renvoyé (toJSON du modèle)
    const user = await User.scope("withPassword").findByPk(id);
    if (!user) return res.status(404).json({ error: "Utilisateur introuvable" });

    // Changer de mot de passe demande l'ancien : un token volé ne suffit pas pour prendre le compte
    if (changes.password !== undefined) {
        const { currentPassword } = req.body;
        if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, user.password))) {
            return res.status(422).json({ errors: { currentPassword: ["Mot de passe actuel incorrect"] } });
        }
    }

    // fields : seuls ces champs peuvent être écrits ; le nouveau mot de passe est hashé par le hook beforeUpdate
    await user.update(changes, { fields: PROFILE_FIELDS });
    res.json(user);
});

// Changement de rôle : ADMIN uniquement. Seul role est lu dans le body.
// Un admin ne peut pas se retirer lui-même ses droits : il ne pourrait plus revenir en arrière
router.patch("/:id/role", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const { id } = req.params;
    const { role } = req.body ?? {};

    if (!ROLES.includes(role)) {
        return res.status(422).json({ errors: { role: [`Rôle inconnu (valeurs possibles : ${ROLES.join(", ")})`] } });
    }
    if (!UUID_REGEX.test(id)) return res.status(404).json({ error: "Utilisateur introuvable" });

    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ error: "Utilisateur introuvable" });
    if (user.id === req.user.id && role !== "ADMIN") {
        return res.status(409).json({ error: "Vous ne pouvez pas retirer vos propres droits d'administrateur" });
    }

    // fields : même si l'objet contenait autre chose, seul le rôle peut être modifié ici
    await user.update({ role }, { fields: ["role"] });
    res.json(user);
});

export default router;
