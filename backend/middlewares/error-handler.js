// Gestionnaire d'erreurs centralisé : dernier middleware de server.js.
// Express 5 y envoie automatiquement les erreurs levées dans les routes,
// y compris dans les fonctions async (pas besoin de try/catch partout).
// Les 4 paramètres sont obligatoires : c'est ce qui indique à Express
// qu'il s'agit d'un gestionnaire d'erreurs.
export default function errorHandler(error, req, res, next) {
    // JSON mal formé envoyé par le client (erreur levée par express.json())
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Le corps de la requête n'est pas un JSON valide" });
    }

    // Toute autre erreur : on garde le détail dans la console du serveur,
    // mais le client ne reçoit qu'un message générique (pas de fuite d'information).
    console.error(error);
    res.status(500).json({ error: "Erreur interne du serveur" });
}
