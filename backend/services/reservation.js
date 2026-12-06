import { Op } from "sequelize";
import { connection, Brand, Motorcycle, Reservation } from "../models/index.js";

// Statuts qui bloquent la moto sur leurs dates
const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "ONGOING"];
const CANCELLABLE_STATUSES = ["PENDING", "CONFIRMED"];
const MAX_DAYS = 30;
const BIG_ENGINE_CC = 900;
const MIN_LICENSE_YEARS = 3;
const CANCEL_MIN_HOURS = 48;
const SORTABLE_FIELDS = ["startDate", "endDate", "createdAt", "totalPrice", "status"];
const DAY_MS = 24 * 60 * 60 * 1000;

// Erreur métier : la route la transforme en réponse HTTP (status + message)
export class ReservationError extends Error {
    constructor(status, message, field) {
        super(message);
        this.status = status;
        this.field = field;
    }
}

// Seules les infos utiles au client : ni coûts d'entretien, ni statut interne inutile
const motorcycleInclude = {
    model: Motorcycle,
    attributes: ["id", "model", "year", "engineCc", "category", "dailyPrice", "depositAmount", "imageUrl"],
    include: [{ model: Brand, attributes: ["id", "name"] }],
};

function today() {
    return new Date().toISOString().slice(0, 10);
}

// Refuse aussi les dates impossibles (2027-02-30, 2027-13-01)
function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Un id mal formé ferait planter PostgreSQL (500) : on le traite comme introuvable (404)
function isUuid(value) {
    // typeof : un tableau ["<uuid>"] passerait le test (converti en texte) puis ferait planter findByPk (500)
    return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Nombre de jours facturés : du 10 au 12 = 2 jours
function countDays(startDate, endDate) {
    return Math.round((new Date(endDate) - new Date(startDate)) / DAY_MS);
}

function checkDates(startDate, endDate) {
    if (!isValidDate(startDate)) throw new ReservationError(422, "Date de début invalide (format AAAA-MM-JJ)", "startDate");
    if (!isValidDate(endDate)) throw new ReservationError(422, "Date de fin invalide (format AAAA-MM-JJ)", "endDate");
    if (startDate < today()) throw new ReservationError(422, "La date de début ne peut pas être dans le passé", "startDate");
    if (endDate <= startDate) throw new ReservationError(422, "La date de fin doit être après la date de début", "endDate");
    if (countDays(startDate, endDate) > MAX_DAYS) {
        throw new ReservationError(422, `La location ne peut pas dépasser ${MAX_DAYS} jours`, "endDate");
    }
}

function checkLicense(user, motorcycle) {
    if (!user.licenseDate) {
        throw new ReservationError(403, "Renseignez votre permis dans votre profil avant de réserver");
    }
    if (motorcycle.engineCc > BIG_ENGINE_CC) {
        const limit = new Date();
        limit.setUTCFullYear(limit.getUTCFullYear() - MIN_LICENSE_YEARS);
        if (user.licenseDate > limit.toISOString().slice(0, 10)) {
            throw new ReservationError(403, `Permis A depuis au moins ${MIN_LICENSE_YEARS} ans requis pour une moto de plus de ${BIG_ENGINE_CC} cm³`);
        }
    }
}

// Deux réservations se chevauchent si l'une commence avant la fin de l'autre ;
// le jour du retour reste réservable par le client suivant
function overlapWhere(motorcycleId, startDate, endDate) {
    return {
        motorcycleId,
        status: ACTIVE_STATUSES,
        startDate: { [Op.lt]: endDate },
        endDate: { [Op.gt]: startDate },
    };
}

// user : l'utilisateur connecté (issu du token), jamais une donnée du body
export async function createReservation(user, { motorcycleId, startDate, endDate } = {}) {
    checkDates(startDate, endDate);
    if (!isUuid(motorcycleId)) throw new ReservationError(404, "Moto introuvable");

    return connection.transaction(async (transaction) => {
        // Verrou sur la moto : deux réservations simultanées de la même moto passent l'une après l'autre,
        // la seconde voit donc la première au moment de vérifier le chevauchement
        const motorcycle = await Motorcycle.findByPk(motorcycleId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!motorcycle || !motorcycle.isPublished) throw new ReservationError(404, "Moto introuvable");
        if (motorcycle.status !== "AVAILABLE") throw new ReservationError(409, "Cette moto n'est pas disponible à la location");

        checkLicense(user, motorcycle);

        const overlaps = await Reservation.count({ where: overlapWhere(motorcycleId, startDate, endDate), transaction });
        if (overlaps > 0) throw new ReservationError(409, "La moto est déjà réservée sur une partie de ces dates");

        // Prix calculé ici, jamais lu depuis la requête ; statut PENDING par défaut
        const totalPrice = countDays(startDate, endDate) * Number(motorcycle.dailyPrice);
        const reservation = await Reservation.create(
            { userId: user.id, motorcycleId, startDate, endDate, totalPrice },
            { transaction },
        );
        return Reservation.findByPk(reservation.id, { include: [motorcycleInclude], transaction });
    });
}

// Filtres en liste blanche : seuls status, page, itemsPerPage et sort sont pris en compte
export async function listUserReservations(userId, { status, page, itemsPerPage, sort } = {}) {
    const where = { userId };
    if (status !== undefined) {
        if (!Reservation.getAttributes().status.values.includes(status)) {
            throw new ReservationError(400, "Statut de réservation inconnu");
        }
        where.status = status;
    }

    const limit = Math.min(Math.max(parseInt(itemsPerPage, 10) || 10, 1), 50);
    const offset = (Math.max(parseInt(page, 10) || 1, 1) - 1) * limit;

    let order = [["startDate", "DESC"]];
    if (sort) {
        // ?sort=a&sort=b donne un tableau : sans ce test, sort.startsWith ferait planter le serveur (500)
        if (typeof sort !== "string") throw new ReservationError(400, "Tri impossible sur ce champ");
        const key = sort.startsWith("-") ? sort.slice(1) : sort;
        if (!SORTABLE_FIELDS.includes(key)) throw new ReservationError(400, "Tri impossible sur ce champ");
        order = [[key, sort.startsWith("-") ? "DESC" : "ASC"]];
    }

    const { rows, count } = await Reservation.findAndCountAll({ where, include: [motorcycleInclude], order, limit, offset });
    return { data: rows, total: count };
}

// Filtre sur userId directement dans la requête : la réservation d'un autre renvoie null (donc 404)
export async function getUserReservation(userId, id) {
    if (!isUuid(id)) return null;
    return Reservation.findOne({ where: { id, userId }, include: [motorcycleInclude] });
}

export async function cancelUserReservation(userId, id) {
    if (!isUuid(id)) throw new ReservationError(404, "Réservation introuvable");

    return connection.transaction(async (transaction) => {
        const reservation = await Reservation.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
        if (!reservation) throw new ReservationError(404, "Réservation introuvable");
        if (!CANCELLABLE_STATUSES.includes(reservation.status)) {
            throw new ReservationError(409, "Cette réservation ne peut plus être annulée");
        }
        const hoursBeforeStart = (new Date(`${reservation.startDate}T00:00:00Z`) - Date.now()) / (60 * 60 * 1000);
        if (hoursBeforeStart <= CANCEL_MIN_HOURS) {
            throw new ReservationError(409, `Annulation impossible moins de ${CANCEL_MIN_HOURS} h avant le début de la location`);
        }

        await reservation.update({ status: "CANCELLED" }, { transaction });
        return Reservation.findByPk(id, { include: [motorcycleInclude], transaction });
    });
}

// Plages déjà prises (à venir), sans aucune info sur les clients : pour le calendrier de la fiche moto
export async function getMotorcycleAvailability(motorcycleId) {
    if (!isUuid(motorcycleId)) return null;
    const motorcycle = await Motorcycle.findOne({ where: { id: motorcycleId, isPublished: true }, attributes: ["id"] });
    if (!motorcycle) return null;

    return Reservation.findAll({
        where: { motorcycleId, status: ACTIVE_STATUSES, endDate: { [Op.gt]: today() } },
        attributes: ["startDate", "endDate"],
        order: [["startDate", "ASC"]],
    });
}

// Changements de statut que l'admin peut faire à la main. ONGOING et COMPLETED ne sont posés
// que par les états des lieux (départ et retour, partie B)
const ADMIN_TRANSITIONS = {
    PENDING: ["CONFIRMED", "REJECTED"],
    CONFIRMED: ["CANCELLED"],
};

export async function changeReservationStatus(id, status) {
    if (!Reservation.getAttributes().status.values.includes(status)) {
        throw new ReservationError(422, "Statut inconnu", "status");
    }
    if (!isUuid(id)) throw new ReservationError(404, "Réservation introuvable");

    return connection.transaction(async (transaction) => {
        const reservation = await Reservation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
        if (!reservation) throw new ReservationError(404, "Réservation introuvable");

        const allowed = ADMIN_TRANSITIONS[reservation.status] ?? [];
        if (!allowed.includes(status)) {
            throw new ReservationError(409, `Impossible de passer une réservation ${reservation.status} en ${status}`);
        }

        // Confirmer engage la moto : elle doit être louable et la location ne doit pas avoir déjà commencé
        if (status === "CONFIRMED") {
            const motorcycle = await Motorcycle.findByPk(reservation.motorcycleId, { transaction, lock: transaction.LOCK.UPDATE });
            if (motorcycle.status !== "AVAILABLE" || !motorcycle.isPublished) {
                throw new ReservationError(409, "Cette moto n'est plus disponible à la location");
            }
            if (reservation.startDate < today()) {
                throw new ReservationError(409, "La date de début est passée : refusez plutôt cette réservation");
            }
        }

        await reservation.update({ status }, { transaction });
        return reservation;
    });
}
