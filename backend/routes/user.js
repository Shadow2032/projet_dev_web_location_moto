import { Router } from "express";
import User from "../models/user.js";

const router = new Router();

// Inscription : seuls ces champs sont lus dans le body ; role n'en fait pas partie, il vaut donc USER (valeur par défaut)
router.post("", async (req, res) => {
    const { email, password, firstName, lastName, licenseNumber, licenseDate } = req.body ?? {};
    const user = await User.create({ email, password, firstName, lastName, licenseNumber, licenseDate });
    res.status(200).json(user);
});

export default router;
