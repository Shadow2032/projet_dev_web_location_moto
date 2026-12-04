import { Model, DataTypes } from "sequelize";
import connection from "./db.js";

class UsageLog extends Model {}

UsageLog.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        type: {
            type: DataTypes.ENUM("CHECKOUT", "RETURN"),
            allowNull: false,
        },
        mileage: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { min: { args: [0], msg: "Le kilométrage doit être positif" } },
        },
        // Niveau d'essence en pourcentage
        fuelLevel: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: {
                min: { args: [0], msg: "Le niveau d'essence doit être entre 0 et 100" },
                max: { args: [100], msg: "Le niveau d'essence doit être entre 0 et 100" },
            },
        },
        conditionNotes: {
            type: DataTypes.TEXT,
        },
        damageReported: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },
    },
    {
        sequelize: connection,
        // Un état des lieux n'est jamais modifié après coup : pas de updatedAt
        updatedAt: false,
        // Un seul état des lieux de départ et un seul de retour par réservation
        indexes: [{ unique: true, fields: ["reservationId", "type"] }],
    },
);

export default UsageLog;
