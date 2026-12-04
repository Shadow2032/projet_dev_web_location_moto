import { Router } from "express";
import { Brand, Motorcycle } from "../models/index.js";
import checkAuth from "../middlewares/check-auth.js";
import checkRole from "../middlewares/check-role.js";

const router = new Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = { error: "Marque introuvable" };

// Seuls champs qu'un admin peut envoyer : id, createdAt… ne sont jamais lus dans le body.
// Un champ absent devient null : sinon update() le garderait tel quel au lieu de le refuser (PUT = remplacement complet)
function brandFields(body) {
    const { name = null, country = null, logoUrl = null } = body ?? {};
    return { name, country, logoUrl };
}

// Un id mal formé ferait planter PostgreSQL (500) : on le traite comme introuvable
async function findBrand(id) {
    if (!UUID_REGEX.test(id)) return null;
    return Brand.findByPk(id);
}

// Liste publique, par ordre alphabétique (quelques marques seulement : pas de pagination)
router.get("", async (req, res) => {
    const brands = await Brand.findAll({ order: [["name", "DESC"]] });
    res.json(brands);
});

router.get("/:id", async (req, res) => {
    const brand = await findBrand(req.params.id);
    if (!brand) return res.status(404).json(NOT_FOUND);
    res.json(brand);
});

router.post("", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const brand = await Brand.create(brandFields(req.body));
    res.status(201).json(brand);
});

// PUT = remplacement complet : un champ obligatoire absent est refusé (422)
router.put("/:id", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const brand = await findBrand(req.params.id);
    if (!brand) return res.status(404).json(NOT_FOUND);
    await brand.update(brandFields(req.body));
    res.json(brand);
});

// La base refuse aussi (RESTRICT), mais on vérifie avant pour renvoyer un message clair
router.delete("/:id", checkAuth, checkRole("ADMIN"), async (req, res) => {
    const brand = await findBrand(req.params.id);
    if (!brand) return res.status(404).json(NOT_FOUND);

    const motorcycles = await Motorcycle.count({ where: { brandId: brand.id } });
    if (motorcycles > 0) {
        return res.status(409).json({ error: `Impossible de supprimer cette marque : ${motorcycles} moto(s) y sont rattachées` });
    }

    await brand.destroy();
    res.sendStatus(204);
});

export default router;
