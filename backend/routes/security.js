import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.js";

const router = new Router();

// Durée de validité du token : passé ce délai, il faut se reconnecter
const TOKEN_DURATION = "2h";

// Hash d'un mot de passe bidon, calculé une seule fois au démarrage, avec le même coût que les vrais (genSalt par défaut).
// Si l'email est inconnu, on compare quand même à ce hash : la réponse prend le même temps,
// sinon sa rapidité révélerait que le compte n'existe pas
const DUMMY_HASH = bcrypt.hashSync("compte-inexistant", bcrypt.genSaltSync());

router.post("/login", async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
        return res.status(400).json({ error: "Email et mot de passe obligatoires" });
    }

    // Scope withPassword : seul endroit de l'API où le hash est lu, pour le comparer
    // Emails enregistrés en minuscules : « Lucas.Petit@mail.fr » retrouve le compte « lucas.petit@mail.fr »
    const user = await User.scope("withPassword").findOne({ where: { email: email.trim().toLowerCase() } });

    // Même réponse, et dans le même temps, si l'email est inconnu ou si le mot de passe est faux :
    // on ne révèle pas quels comptes existent
    const passwordMatches = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !passwordMatches) {
        return res.status(401).json({ error: "Email ou mot de passe incorrect" });
    }

    // Le contenu d'un JWT est lisible par tous : on n'y met que l'id (subject), le reste est relu en base
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: TOKEN_DURATION });
    res.json({ token });
});

export default router;
