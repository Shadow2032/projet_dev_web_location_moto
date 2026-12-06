import { connection, User, Brand, Motorcycle, Reservation, UsageLog, Maintenance } from "./models/index.js";

// Date "AAAA-MM-JJ" décalée de n jours par rapport à aujourd'hui : les données restent cohérentes quel que soit le jour du seed
function daysFromNow(n) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + n);
    return date.toISOString().slice(0, 10);
}

const users = [
    // Les trois admins sont les membres de l'équipe (emails fictifs : le repo est public)
    { key: "alexandre", email: "alexandre@motoluxe.fr", password: "Admin1234", firstName: "Alexandre", lastName: "Missud", role: "ADMIN" },
    { key: "nathan", email: "nathan@motoluxe.fr", password: "Admin1234", firstName: "Nathan", lastName: "Lefebvre", role: "ADMIN" },
    { key: "ethan", email: "ethan@motoluxe.fr", password: "Admin1234", firstName: "Ethan", lastName: "Samuel", role: "ADMIN" },
    { key: "lucas", email: "lucas.petit@mail.fr", password: "User1234", firstName: "Lucas", lastName: "Petit", licenseNumber: "15AB12345", licenseDate: "2015-04-12" },
    { key: "emma", email: "emma.durand@mail.fr", password: "User1234", firstName: "Emma", lastName: "Durand", licenseNumber: "19CD67890", licenseDate: "2019-09-03" },
    { key: "chloe", email: "chloe.laurent@mail.fr", password: "User1234", firstName: "Chloé", lastName: "Laurent", licenseNumber: "12EF24680", licenseDate: "2012-06-18" },
    { key: "thomas", email: "thomas.roux@mail.fr", password: "User1234", firstName: "Thomas", lastName: "Roux", licenseNumber: "21GH13579", licenseDate: "2021-01-10" },
    // Permis depuis 1 an : ne peut pas louer de moto de plus de 900 cm³
    { key: "leo", email: "leo.moreau@mail.fr", password: "User1234", firstName: "Léo", lastName: "Moreau", licenseNumber: "JP0000001", licenseDate: daysFromNow(-365) },
];

const brands = [
    { name: "Ducati", country: "Italie" },
    { name: "MV Agusta", country: "Italie" },
    { name: "BMW Motorrad", country: "Allemagne" },
    { name: "Harley-Davidson", country: "États-Unis" },
    { name: "Triumph", country: "Royaume-Uni" },
    { name: "KTM", country: "Autriche" },
];

const motorcycles = [
    { key: "panigale", brand: "Ducati", model: "Panigale V4 R", year: 2023, engineCc: 998, horsepower: 218, category: "SPORT", dailyPrice: 390, depositAmount: 8000, mileage: 4200, description: "La sportive de référence de Ducati, issue de la compétition." },
    { key: "monster", brand: "Ducati", model: "Monster+", year: 2023, engineCc: 937, horsepower: 111, category: "ROADSTER", dailyPrice: 190, depositAmount: 3000, mileage: 8900, description: "Un roadster léger et agile, idéal en ville comme sur route." },
    { key: "multistrada", brand: "Ducati", model: "Multistrada 950 S", year: 2023, engineCc: 937, horsepower: 113, category: "ADVENTURE", dailyPrice: 290, depositAmount: 5000, mileage: 6100, description: "Une trail grand confort pour les longs voyages." },
    { key: "brutale", brand: "MV Agusta", model: "Brutale 1000 RS", year: 2024, engineCc: 998, horsepower: 208, category: "ROADSTER", dailyPrice: 210, depositAmount: 3500, mileage: 11200, description: "Un quatre-cylindres au design italien très affirmé." },
    // Nouvelle arrivée pas encore publiée : invisible dans le catalogue public
    { key: "superveloce", brand: "MV Agusta", model: "Superveloce 800", year: 2022, engineCc: 798, horsepower: 147, category: "SPORT", dailyPrice: 450, depositAmount: 10000, mileage: 1500, isPublished: false, description: "Une sportive au style néo-rétro." },
    // En maintenance après un dommage signalé au retour (voir la réservation d'Emma)
    { key: "m1000rr", brand: "BMW Motorrad", model: "S 1000 RR", year: 2024, engineCc: 999, horsepower: 210, category: "SPORT", dailyPrice: 420, depositAmount: 9000, mileage: 7300, status: "MAINTENANCE", description: "La superbike de BMW, en finition M." },
    { key: "gs", brand: "BMW Motorrad", model: "R 1300 GS", year: 2024, engineCc: 1300, horsepower: 145, category: "ADVENTURE", dailyPrice: 240, depositAmount: 4000, mileage: 9800, description: "La trail emblématique, à l'aise sur tous les terrains." },
    { key: "k1600", brand: "BMW Motorrad", model: "K 1600 GTL", year: 2023, engineCc: 1649, horsepower: 160, category: "TOURING", dailyPrice: 260, depositAmount: 4500, mileage: 15400, description: "Six cylindres en ligne pour voyager en duo tout confort." },
    { key: "f900r", brand: "BMW Motorrad", model: "F 900 R", year: 2023, engineCc: 895, horsepower: 105, category: "ROADSTER", dailyPrice: 150, depositAmount: 2500, mileage: 12600, description: "Un roadster accessible, parfait pour les jeunes permis." },
    { key: "roadglide", brand: "Harley-Davidson", model: "Road Glide", year: 2024, engineCc: 1923, horsepower: 107, category: "TOURING", dailyPrice: 280, depositAmount: 5000, mileage: 5400, description: "La routière américaine par excellence." },
    // Retirée de la location : n'est plus publiée
    { key: "fatboy", brand: "Harley-Davidson", model: "Fat Boy 114", year: 2021, engineCc: 1868, horsepower: 94, category: "CUSTOM", dailyPrice: 230, depositAmount: 4000, mileage: 38500, status: "RETIRED", isPublished: false, description: "Un custom massif au style intemporel." },
    { key: "speedtriple", brand: "Triumph", model: "Speed Triple 1050", year: 2013, engineCc: 1050, horsepower: 135, category: "ROADSTER", dailyPrice: 230, depositAmount: 4000, mileage: 3900, description: "Un hyper-roadster britannique au caractère bien trempé." },
    { key: "streettriple", brand: "Triumph", model: "Street Triple R", year: 2014, engineCc: 675, horsepower: 106, category: "ROADSTER", dailyPrice: 160, depositAmount: 2500, mileage: 10300, description: "Légère et précise, accessible aux permis récents." },
    { key: "superduke", brand: "KTM", model: "1290 Super Duke R", year: 2019, engineCc: 1301, horsepower: 177, category: "ROADSTER", dailyPrice: 260, depositAmount: 4500, mileage: 2800, description: "La « Beast » autrichienne, radicale et puissante." },
    { key: "adventure", brand: "KTM", model: "1050 Adventure", year: 2016, engineCc: 1050, horsepower: 95, category: "ADVENTURE", dailyPrice: 170, depositAmount: 2500, mileage: 14100, description: "Une trail polyvalente, à l'aise sur route comme sur piste." },
];

// start / end : décalage en jours par rapport à aujourd'hui
const reservations = [
    { key: "lucasMonster", user: "lucas", moto: "monster", start: -60, end: -55, status: "COMPLETED" },
    { key: "lucasPanigale", user: "lucas", moto: "panigale", start: -40, end: -37, status: "COMPLETED" },
    { key: "emmaM1000rr", user: "emma", moto: "m1000rr", start: -10, end: -7, status: "COMPLETED" },
    { key: "thomasSuperduke", user: "thomas", moto: "superduke", start: -20, end: -18, status: "CANCELLED" },
    { key: "chloeK1600", user: "chloe", moto: "k1600", start: -3, end: 2, status: "ONGOING" },
    // Commence dans moins de 48 h : le client ne peut plus l'annuler
    { key: "lucasRoadglide", user: "lucas", moto: "roadglide", start: 1, end: 4, status: "CONFIRMED" },
    { key: "emmaMultistrada", user: "emma", moto: "multistrada", start: 10, end: 14, status: "CONFIRMED" },
    // Refusée : permis trop récent pour une moto de plus de 900 cm³
    { key: "leoGs", user: "leo", moto: "gs", start: 5, end: 7, status: "REJECTED" },
    { key: "thomasSpeedtriple", user: "thomas", moto: "speedtriple", start: 15, end: 17, status: "PENDING" },
    { key: "leoStreettriple", user: "leo", moto: "streettriple", start: 20, end: 22, status: "PENDING" },
    { key: "chloePanigale", user: "chloe", moto: "panigale", start: 25, end: 28, status: "PENDING" },
];

// Kilométrages cohérents avec celui des motos (le RETURN donne le kilométrage actuel)
const usageLogs = [
    { reservation: "lucasMonster", type: "CHECKOUT", mileage: 8500, fuelLevel: 100, conditionNotes: "Aucune rayure." },
    { reservation: "lucasMonster", type: "RETURN", mileage: 8900, fuelLevel: 60, conditionNotes: "RAS." },
    { reservation: "lucasPanigale", type: "CHECKOUT", mileage: 3800, fuelLevel: 100, conditionNotes: "Pneus neufs." },
    { reservation: "lucasPanigale", type: "RETURN", mileage: 4200, fuelLevel: 40, conditionNotes: "RAS." },
    { reservation: "emmaM1000rr", type: "CHECKOUT", mileage: 6900, fuelLevel: 100, conditionNotes: "Aucune rayure." },
    { reservation: "emmaM1000rr", type: "RETURN", mileage: 7300, fuelLevel: 30, conditionNotes: "Carénage droit rayé et levier de frein tordu (chute à l'arrêt).", damageReported: true },
    { reservation: "chloeK1600", type: "CHECKOUT", mileage: 15400, fuelLevel: 100, conditionNotes: "Valises latérales fournies." },
];

const maintenances = [
    { moto: "m1000rr", date: -6, type: "REPARATION", cost: 1250, notes: "Remplacement du carénage droit et du levier de frein." },
    { moto: "panigale", date: -30, type: "REVISION", cost: 480, notes: "Révision des 4 000 km." },
    { moto: "monster", date: -50, type: "PNEUS", cost: 410, notes: "Pneus avant et arrière remplacés." },
    { moto: "gs", date: -45, type: "REVISION", cost: 390 },
    { moto: "k1600", date: -90, type: "PNEUS", cost: 520 },
    { moto: "fatboy", date: -120, type: "REVISION", cost: 350, notes: "Dernière révision avant retrait de la flotte." },
];

async function seed() {
    await connection.transaction(async (transaction) => {
        // On vide toutes les tables, une par une (une transaction n'exécute qu'une requête à la fois) :
        // le seed peut être relancé autant de fois que nécessaire
        for (const model of [UsageLog, Maintenance, Reservation, Motorcycle, Brand, User]) {
            await model.truncate({ cascade: true, transaction });
        }

        // create un par un (et pas bulkCreate) : déclenche le hook qui hashe le mot de passe
        const userIds = {};
        for (const { key, ...user } of users) {
            userIds[key] = (await User.create(user, { transaction })).id;
        }
        const adminId = userIds.alexandre;

        const createdBrands = await Brand.bulkCreate(brands, { validate: true, transaction });
        const brandIds = Object.fromEntries(createdBrands.map((b) => [b.name, b.id]));

        const createdMotos = await Motorcycle.bulkCreate(
            // Photos dans frontend/public/images : <clé>-1.jpg est la miniature, <clé>-1 et <clé>-2 forment la galerie
            motorcycles.map(({ key, brand, ...moto }) => ({
                isPublished: true,
                ...moto,
                brandId: brandIds[brand],
                imageUrl: `/images/${key}-1.jpg`,
                images: [1, 2].map((n) => `/images/${key}-${n}.jpg`),
            })),
            { validate: true, transaction },
        );
        const motos = Object.fromEntries(motorcycles.map((m, i) => [m.key, createdMotos[i]]));

        // Prix total = nombre de jours × prix journalier, comme le calculera l'API
        const createdReservations = await Reservation.bulkCreate(
            reservations.map((r) => ({
                userId: userIds[r.user],
                motorcycleId: motos[r.moto].id,
                startDate: daysFromNow(r.start),
                endDate: daysFromNow(r.end),
                totalPrice: (r.end - r.start) * Number(motos[r.moto].dailyPrice),
                status: r.status,
            })),
            { validate: true, transaction },
        );
        const reservationIds = Object.fromEntries(reservations.map((r, i) => [r.key, createdReservations[i].id]));

        await UsageLog.bulkCreate(
            usageLogs.map(({ reservation, ...log }) => ({ ...log, reservationId: reservationIds[reservation], createdById: adminId })),
            { validate: true, transaction },
        );

        await Maintenance.bulkCreate(
            maintenances.map(({ moto, date, ...maintenance }) => ({ ...maintenance, motorcycleId: motos[moto].id, date: daysFromNow(date) })),
            { validate: true, transaction },
        );
    });

    console.log(
        `Seed terminé : ${users.length} utilisateurs, ${brands.length} marques, ${motorcycles.length} motos, ` +
        `${reservations.length} réservations, ${usageLogs.length} états des lieux, ${maintenances.length} entretiens`,
    );
}

seed()
    .catch((error) => {
        console.error("Échec du seed :", error.message);
        process.exitCode = 1;
    })
    .finally(() => connection.close());
