import connection from "./db.js";
import User from "./user.js";
import Brand from "./brand.js";
import Motorcycle from "./motorcycle.js";
import Reservation from "./reservation.js";
import UsageLog from "./usageLog.js";
import Maintenance from "./maintenance.js";

// RESTRICT : impossible de supprimer une marque qui a encore des motos (le catalogue resterait incohérent)
Brand.hasMany(Motorcycle, { foreignKey: { name: "brandId", allowNull: false }, onDelete: "RESTRICT" });
Motorcycle.belongsTo(Brand, { foreignKey: { name: "brandId", allowNull: false } });

// RESTRICT : on garde l'historique des locations (chiffre d'affaires, stats) ;
// pour retirer une moto louée par le passé, on passe son statut à RETIRED
Motorcycle.hasMany(Reservation, { foreignKey: { name: "motorcycleId", allowNull: false }, onDelete: "RESTRICT" });
Reservation.belongsTo(Motorcycle, { foreignKey: { name: "motorcycleId", allowNull: false } });

// RESTRICT : un client ne disparaît pas tant qu'il a des réservations
User.hasMany(Reservation, { foreignKey: { name: "userId", allowNull: false }, onDelete: "RESTRICT" });
Reservation.belongsTo(User, { foreignKey: { name: "userId", allowNull: false } });

// CASCADE : un état des lieux n'a pas de sens sans sa réservation
Reservation.hasMany(UsageLog, { foreignKey: { name: "reservationId", allowNull: false }, onDelete: "CASCADE" });
UsageLog.belongsTo(Reservation, { foreignKey: { name: "reservationId", allowNull: false } });

// RESTRICT : on garde la trace de l'admin qui a fait l'état des lieux
User.hasMany(UsageLog, { as: "createdUsageLogs", foreignKey: { name: "createdById", allowNull: false }, onDelete: "RESTRICT" });
UsageLog.belongsTo(User, { as: "createdBy", foreignKey: { name: "createdById", allowNull: false } });

// CASCADE : l'historique d'entretien appartient à la moto et disparaît avec elle
Motorcycle.hasMany(Maintenance, { foreignKey: { name: "motorcycleId", allowNull: false }, onDelete: "CASCADE" });
Maintenance.belongsTo(Motorcycle, { foreignKey: { name: "motorcycleId", allowNull: false } });

export { connection, User, Brand, Motorcycle, Reservation, UsageLog, Maintenance };
