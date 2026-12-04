// Import depuis index.js (et pas db.js) : les relations doivent être déclarées pour créer les clés étrangères
import { connection } from "./models/index.js";

// alter : crée les tables manquantes et adapte les existantes sans supprimer les données
connection
    .sync({ alter: true })
    .then(() => console.log("Tables synchronisées"))
    .catch((error) => {
        console.error("Échec de la migration :", error.message);
        process.exitCode = 1;
    })
    .finally(() => connection.close());
