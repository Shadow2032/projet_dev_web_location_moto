// À placer après checkAuth : router.get("/...", checkAuth, checkRole("ADMIN"), ...)
export default function checkRole(...roles) {
    return (req, res, next) => {
        if (!req.user) return res.status(401).json({ error: "Authentification requise" });
        // Connecté mais pas le bon rôle : 403 (on sait qui il est, il n'a pas le droit)
        if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Accès refusé" });
        next();
    };
}
