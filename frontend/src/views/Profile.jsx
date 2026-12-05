import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import FormBuilder from '@/components/FormBuilder'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/api'

function today() {
  return new Date().toISOString().slice(0, 10)
}

// Mêmes règles que le modèle User du back (qui revérifie de toute façon). L'email et le rôle ne sont pas modifiables
const PROFILE_FIELDS = [
  { name: 'firstName', label: 'Prénom', required: true, autoComplete: 'given-name' },
  { name: 'lastName', label: 'Nom', required: true, autoComplete: 'family-name' },
  { name: 'licenseNumber', label: 'Numéro de permis', placeholder: '15AB12345' },
  {
    name: 'licenseDate',
    label: 'Date d’obtention du permis A',
    type: 'date',
    max: today(),
    help: 'Nécessaire pour réserver. Plus de 900 cm³ : permis depuis au moins 3 ans.',
    validate: (value) => (value && value > today() ? 'La date de permis ne peut pas être dans le futur' : null),
  },
]

const PASSWORD_FIELDS = [
  { name: 'currentPassword', label: 'Mot de passe actuel', type: 'password', required: true, autoComplete: 'current-password', fullWidth: true },
  {
    name: 'password',
    label: 'Nouveau mot de passe',
    type: 'password',
    required: true,
    autoComplete: 'new-password',
    validate: (value) => (value.length < 8 ? 'Le mot de passe doit contenir au moins 8 caractères' : null),
  },
  {
    name: 'confirmPassword',
    label: 'Confirmation du nouveau mot de passe',
    type: 'password',
    required: true,
    autoComplete: 'new-password',
    validate: (value, values) => (value !== values.password ? 'Les deux mots de passe ne correspondent pas' : null),
  },
]

const ROLES = { USER: 'Client', ADMIN: 'Administrateur' }

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [notice, setNotice] = useState('')
  // Incrémenté après un changement de mot de passe : un nouveau formulaire vide (key)
  const [passwordFormKey, setPasswordFormKey] = useState(0)

  // Le back renvoie l'utilisateur à jour : il remplace celui de l'AuthContext (prénom à jour partout sur le site)
  async function handleProfileSubmit(values) {
    setNotice('')
    updateUser(await apiFetch(`/users/${user.id}`, { method: 'PATCH', body: values }))
    setNotice('Vos informations ont été enregistrées')
  }

  // confirmPassword ne sert qu'au front : il n'est pas envoyé
  async function handlePasswordSubmit({ currentPassword, password }) {
    setNotice('')
    await apiFetch(`/users/${user.id}`, { method: 'PATCH', body: { currentPassword, password } })
    setPasswordFormKey((key) => key + 1)
    setNotice('Votre mot de passe a été modifié')
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Mon profil</h1>
        <p className="text-muted-foreground">
          {user.email} · {ROLES[user.role] ?? user.role}
        </p>
      </div>

      {notice && (
        <p role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Informations</CardTitle>
          <CardDescription>L’adresse email sert à vous connecter : elle ne peut pas être modifiée.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormBuilder fields={PROFILE_FIELDS} initialValues={user} onSubmit={handleProfileSubmit} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Mot de passe</CardTitle>
          <CardDescription>Par sécurité, votre mot de passe actuel est demandé.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormBuilder
            key={passwordFormKey}
            fields={PASSWORD_FIELDS}
            submitLabel="Changer le mot de passe"
            onSubmit={handlePasswordSubmit}
          />
        </CardContent>
      </Card>
    </section>
  )
}
