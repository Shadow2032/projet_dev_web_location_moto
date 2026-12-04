import { Model, DataTypes } from "sequelize";
import connection from "./db.js";

class Brand extends Model {}

Brand.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { notEmpty: { msg: "Le nom de la marque est obligatoire" } },
        },
        country: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { notEmpty: { msg: "Le pays est obligatoire" } },
        },
        logoUrl: {
            type: DataTypes.STRING,
            validate: { isUrl: { msg: "URL du logo invalide" } },
        },
    },
    {
        sequelize: connection,
        // Unicité en index plutôt que "unique: true" : sync({ alter: true }) dupliquerait la contrainte à chaque migration
        indexes: [{ unique: true, fields: ["name"] }],
    },
);

export default Brand;
