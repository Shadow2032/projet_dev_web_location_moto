import { Router } from "express";
import User from "../models/user.js";
import checkAuth from "../middlewares/check-auth.js";

const router = new Router();

// Inscription : seuls ces champs sont lus dans le body ; role n'en fait pas partie, il vaut donc USER (valeur par défaut)
router.post("", async (req, res) => {
    const { email, password, firstName, lastName, licenseNumber, licenseDate } = req.body ?? {};
    const user = await User.create({ email, password, firstName, lastName, licenseNumber, licenseDate });
    res.status(201).json(user);
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
