import { Sequelize } from "sequelize";

// Connexion unique à PostgreSQL, partagée par tous les modèles.
// L'adresse de la base vient de la variable d'environnement DATABASE_URL.
const connection = new Sequelize(process.env.DATABASE_URL, {
    logging: false,
});

// Test de la connexion au démarrage : si la base est injoignable,
// on affiche un message clair sans faire planter le serveur.
connection
    .authenticate()
    .then(() => console.log("Base de données connectée"))
    .catch((error) =>
        console.warn(`Base de données injoignable : ${error.message || error.name}`),
    );

export default connection;
