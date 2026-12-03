// Placé après toutes les routes : si aucune n'a répondu, la route n'existe pas.
// On renvoie un 404 en JSON (et non la page HTML par défaut d'Express).
export default function notFound(req, res) {
    res.status(404).json({
        error: `Route introuvable : ${req.method} ${req.originalUrl}`,
    });
}
