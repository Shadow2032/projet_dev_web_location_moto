// Gestionnaire d'erreurs centralisé : dernier middleware de server.js.
// Express 5 y envoie automatiquement les erreurs levées dans les routes,
// y compris dans les fonctions async (pas besoin de try/catch partout).
// Les 4 paramètres sont obligatoires : c'est ce qui indique à Express
// qu'il s'agit d'un gestionnaire d'erreurs.
// Regroupe les erreurs Sequelize par champ : { email: ["Adresse email invalide"], ... }
function errorsByField(errors, message) {
    const result = {};
    for (const { path, validatorKey, message: original } of errors) {
        const text = message ?? (validatorKey === "is_null" ? "Ce champ est obligatoire" : original);
        (result[path] ??= []).push(text);
    }
    return result;
}

export default function errorHandler(error, req, res, next) {
    // JSON mal formé envoyé par le client (erreur levée par express.json())
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Le corps de la requête n'est pas un JSON valide" });
    }

    // Données refusées par les validate / allowNull des modèles : 422 avec le détail par champ (affiché par les formulaires du front)
    if (error.name === "SequelizeValidationError") {
        return res.status(422).json({ errors: errorsByField(error.errors) });
    }

    // Valeur déjà prise (email, nom de marque…)
    if (error.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({ errors: errorsByField(error.errors, "Cette valeur est déjà utilisée") });
    }

    // Toute autre erreur : on garde le détail dans la console du serveur,
    // mais le client ne reçoit qu'un message générique (pas de fuite d'information).
    console.error(error);
    res.status(500).json({ error: "Erreur interne du serveur" });
}
