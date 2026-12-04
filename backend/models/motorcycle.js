import { Model, DataTypes } from "sequelize";
import connection from "./db.js";

class Motorcycle extends Model {}

Motorcycle.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        model: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { notEmpty: { msg: "Le modèle est obligatoire" } },
        },
        year: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: {
                min: { args: [1900], msg: "Année invalide" },
                max: { args: [new Date().getFullYear() + 1], msg: "Année invalide" },
            },
        },
        engineCc: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { min: { args: [50], msg: "La cylindrée doit être d'au moins 50 cm³" } },
        },
        horsepower: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { min: { args: [1], msg: "La puissance doit être positive" } },
        },
        category: {
            type: DataTypes.ENUM("SPORT", "ROADSTER", "TOURING", "CUSTOM", "ADVENTURE"),
            allowNull: false,
        },
        // DECIMAL pour les montants (pas d'erreur d'arrondi) ; PostgreSQL les renvoie sous forme de texte
        dailyPrice: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            validate: { min: { args: [0], msg: "Le prix doit être positif" } },
        },
        depositAmount: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            validate: { min: { args: [0], msg: "La caution doit être positive" } },
        },
        imageUrl: {
            type: DataTypes.STRING,
            validate: { isUrl: { msg: "URL de l'image invalide" } },
        },
        description: {
            type: DataTypes.TEXT,
        },
        status: {
            type: DataTypes.ENUM("AVAILABLE", "MAINTENANCE", "RETIRED"),
            allowNull: false,
            defaultValue: "AVAILABLE",
        },
        mileage: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
            validate: { min: { args: [0], msg: "Le kilométrage doit être positif" } },
        },
        // Une moto non publiée est invisible dans le catalogue public
        isPublished: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },
    },
    {
        sequelize: connection,
        indexes: [{ fields: ["brandId"] }, { fields: ["status", "isPublished"] }],
    },
);

export default Motorcycle;
