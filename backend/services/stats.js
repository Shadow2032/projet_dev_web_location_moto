import { Op, fn, col } from "sequelize";
import { Brand, Motorcycle, Reservation } from "../models/index.js";
import { ReservationError } from "./reservation.js";

// Une location « réelle » : la moto est partie chez le client (état des lieux de départ fait)
const RENTED_STATUSES = ["ONGOING", "COMPLETED"];
const DEFAULT_MONTHS = 6;
const MAX_MONTHS = 24;
const TOP_SIZE = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

function toDateString(date) {
    return date.toISOString().slice(0, 10);
}

// Clé du mois d'une date : "AAAA-MM"
function monthKey(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function round(value, decimals = 2) {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}

// Compte les lignes par valeur d'une colonne (GROUP BY dans PostgreSQL) ; les valeurs absentes valent 0
async function countBy(model, column, values) {
    const rows = await model.findAll({
        attributes: [column, [fn("COUNT", col("id")), "count"]],
        group: [column],
        raw: true,
    });
    const result = Object.fromEntries(values.map((value) => [value, 0]));
    for (const row of rows) result[row[column]] = Number(row.count);
    return result;
}

// months : nombre de mois couverts, mois en cours compris (ex. 6 → les 5 mois précédents + celui-ci)
export async function getStats({ months } = {}) {
    let monthCount = DEFAULT_MONTHS;
    if (months !== undefined) {
        monthCount = Number(months);
        if (!Number.isInteger(monthCount) || monthCount < 1 || monthCount > MAX_MONTHS) {
            throw new ReservationError(400, `months doit être un entier entre 1 et ${MAX_MONTHS}`);
        }
    }

    // Période : du 1er jour du premier mois jusqu'à aujourd'hui inclus
    const now = new Date();
    const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthCount - 1), 1));
    const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const periodDays = Math.round((tomorrow - periodStart) / DAY_MS);

    // Toutes les locations qui touchent la période (seulement les colonnes utiles, aucune info client)
    const rentals = await Reservation.findAll({
        where: {
            status: RENTED_STATUSES,
            startDate: { [Op.lt]: toDateString(tomorrow) },
            endDate: { [Op.gt]: toDateString(periodStart) },
        },
        attributes: ["motorcycleId", "startDate", "endDate", "totalPrice"],
        raw: true,
    });

    // Chiffre d'affaires par mois : tous les mois de la période sont présents (0 s'il n'y a rien), pour le graphique.
    // Une location est comptée en entier dans le mois où elle commence
    const revenueByMonth = new Map();
    for (let i = 0; i < monthCount; i++) {
        const month = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + i, 1));
        revenueByMonth.set(monthKey(month), { month: monthKey(month), revenue: 0, rentals: 0 });
    }

    // Par moto : jours loués dans la période, nombre de locations et chiffre d'affaires
    const byMotorcycle = new Map();
    for (const rental of rentals) {
        const start = new Date(`${rental.startDate}T00:00:00Z`);
        const end = new Date(`${rental.endDate}T00:00:00Z`);
        const price = Number(rental.totalPrice);

        const entry = byMotorcycle.get(rental.motorcycleId) ?? { rentedDays: 0, rentals: 0, revenue: 0 };
        // Seuls les jours compris dans la période comptent (une location peut déborder avant le début)
        const overlap = Math.min(end, tomorrow) - Math.max(start, periodStart);
        entry.rentedDays += Math.max(0, Math.round(overlap / DAY_MS));

        if (start >= periodStart) {
            entry.rentals += 1;
            entry.revenue += price;
            const month = revenueByMonth.get(monthKey(start));
            month.revenue += price;
            month.rentals += 1;
        }
        byMotorcycle.set(rental.motorcycleId, entry);
    }

    // Taux d'occupation de chaque moto encore en service (les motos retirées ne sont plus louables)
    const motorcycles = await Motorcycle.findAll({
        where: { status: { [Op.ne]: "RETIRED" } },
        attributes: ["id", "model", "status"],
        include: [{ model: Brand, attributes: ["id", "name"] }],
    });
    const occupancy = motorcycles
        .map((motorcycle) => {
            const { rentedDays = 0, rentals: count = 0, revenue = 0 } = byMotorcycle.get(motorcycle.id) ?? {};
            return { motorcycle, rentedDays, rentals: count, revenue: round(revenue), rate: round((rentedDays / periodDays) * 100, 1) };
        })
        .sort((a, b) => b.rate - a.rate);

    // Motos les plus louées : nombre de locations, puis chiffre d'affaires en cas d'égalité
    const topMotorcycles = occupancy
        .filter((item) => item.rentals > 0)
        .sort((a, b) => b.rentals - a.rentals || b.revenue - a.revenue)
        .slice(0, TOP_SIZE)
        .map(({ motorcycle, rentals: count, revenue }) => ({ motorcycle, rentals: count, revenue }));

    const monthly = [...revenueByMonth.values()].map((month) => ({ ...month, revenue: round(month.revenue) }));
    const reservationsByStatus = await countBy(Reservation, "status", Reservation.getAttributes().status.values);

    return {
        period: { from: toDateString(periodStart), to: toDateString(now), months: monthCount, days: periodDays },
        totals: {
            revenue: round(monthly.reduce((sum, month) => sum + month.revenue, 0)),
            rentals: monthly.reduce((sum, month) => sum + month.rentals, 0),
            // À traiter par l'admin : affiché en évidence sur le dashboard
            pendingReservations: reservationsByStatus.PENDING,
        },
        reservationsByStatus,
        motorcyclesByStatus: await countBy(Motorcycle, "status", Motorcycle.getAttributes().status.values),
        revenueByMonth: monthly,
        occupancy: occupancy.map(({ motorcycle, rentedDays, rate }) => ({ motorcycle, rentedDays, rate })),
        topMotorcycles,
    };
}
