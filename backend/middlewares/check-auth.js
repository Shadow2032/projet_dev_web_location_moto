import jwt from "jsonwebtoken";
import User from "../models/user.js";

const UNAUTHORIZED = { error: "Authentification requise" };

// Vérifie le token "Authorization: Bearer <token>" et place l'utilisateur connecté dans req.user
export default async function checkAuth(req, res, next) {
    const { authorization } = req.headers;
    if (!authorization) return res.status(401).json(UNAUTHORIZED);

    const [type, token] = authorization.split(" ");
    if (type !== "Bearer" || !token) return res.status(401).json(UNAUTHORIZED);

    let payload;
    try {
        // algorithms : on n'accepte que l'algorithme utilisé à la signature (refuse un token forgé avec "alg": "none")
        payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        // Signature fausse, token modifié ou expiré
        return res.status(401).json(UNAUTHORIZED);
    }

    // Relu en base à chaque requête : un compte supprimé ou un rôle modifié est pris en compte immédiatement
    const user = await User.findByPk(payload.sub);
    if (!user) return res.status(401).json(UNAUTHORIZED);

    req.user = user;
    next();
}
