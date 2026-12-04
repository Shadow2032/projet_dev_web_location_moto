import { Model, DataTypes } from "sequelize";
import connection from "./db.js";

class Reservation extends Model {}

Reservation.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        startDate: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isDate: { msg: "Date de début invalide" } },
        },
        endDate: {
            type: DataTypes.DATEONLY,
            allowNull: false,
            validate: { isDate: { msg: "Date de fin invalide" } },
        },
        // Toujours calculé par le serveur (jours × prix journalier), jamais lu depuis le body
        totalPrice: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            validate: { min: { args: [0], msg: "Le prix total doit être positif" } },
        },
        status: {
            type: DataTypes.ENUM("PENDING", "CONFIRMED", "ONGOING", "COMPLETED", "CANCELLED", "REJECTED"),
            allowNull: false,
            defaultValue: "PENDING",
        },
    },
    {
        sequelize: connection,
        validate: {
            endAfterStart() {
                if (this.startDate && this.endDate && this.endDate <= this.startDate) {
                    throw new Error("La date de fin doit être après la date de début");
                }
            },
        },
        // Le premier index accélère la recherche de chevauchements sur une même moto
        indexes: [
            { fields: ["motorcycleId", "startDate", "endDate"] },
            { fields: ["userId"] },
            { fields: ["status"] },
        ],
    },
);

export default Reservation;
