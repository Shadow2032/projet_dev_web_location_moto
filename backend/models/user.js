import { Model, DataTypes } from "sequelize";
import bcrypt from "bcryptjs";
import connection from "./db.js";

class User extends Model {
    // Le hash du mot de passe ne doit jamais partir dans une réponse, même juste après un create
    toJSON() {
        const values = { ...this.get() };
        delete values.password;
        return values;
    }
}

User.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { isEmail: { msg: "Adresse email invalide" } },
        },
        password: {
            type: DataTypes.STRING,
            allowNull: false,
            // Vérifié sur le mot de passe en clair, avant le hash (validation puis hook beforeCreate)
            validate: { len: { args: [8, 100], msg: "Le mot de passe doit contenir au moins 8 caractères" } },
        },
        firstName: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { notEmpty: { msg: "Le prénom est obligatoire" } },
        },
        lastName: {
            type: DataTypes.STRING,
            allowNull: false,
            validate: { notEmpty: { msg: "Le nom est obligatoire" } },
        },
        // Facultatifs pour un admin ; vérifiés au moment d'une réservation
        licenseNumber: {
            type: DataTypes.STRING,
        },
        licenseDate: {
            type: DataTypes.DATEONLY,
            validate: {
                isDate: { msg: "Date de permis invalide" },
                notInFuture(value) {
                    if (value && new Date(value) > new Date()) {
                        throw new Error("La date de permis ne peut pas être dans le futur");
                    }
                },
            },
        },
        role: {
            type: DataTypes.ENUM("USER", "ADMIN"),
            allowNull: false,
            defaultValue: "USER",
        },
    },
    {
        sequelize: connection,
        // Unicité en index plutôt que "unique: true" : sync({ alter: true }) dupliquerait la contrainte à chaque migration
        indexes: [{ unique: true, fields: ["email"] }],
        // Par défaut, aucune lecture ne renvoie le mot de passe
        defaultScope: { attributes: { exclude: ["password"] } },
        // User.scope("withPassword") : uniquement pour vérifier le mot de passe à la connexion
        scopes: { withPassword: {} },
    },
);

async function hashPassword(user) {
    user.password = await bcrypt.hash(user.password, await bcrypt.genSalt());
}

User.addHook("beforeCreate", hashPassword);

User.addHook("beforeUpdate", (user) => {
    if (user.changed("password")) {
        return hashPassword(user);
    }
});

export default User;
