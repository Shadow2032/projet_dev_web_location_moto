import { Model, DataTypes } from "sequelize";
import connection from "./db.js";

class Maintenance extends Model {}

Maintenance.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        date: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isDate: { msg: "Date invalide" } },
        },
        type: {
            type: DataTypes.ENUM("REVISION", "PNEUS", "REPARATION", "AUTRE"),
            allowNull: false,
        },
        cost: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            validate: { min: { args: [0], msg: "Le coût doit être positif" } },
        },
        notes: {
            type: DataTypes.TEXT,
        },
    },
    {
        sequelize: connection,
        indexes: [{ fields: ["motorcycleId"] }],
    },
);

export default Maintenance;
