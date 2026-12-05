import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import PasswordInput from '@/components/PasswordInput'
import { useAuth } from '@/contexts/AuthContext'
import { apiFetch } from '@/lib/api'

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  licenseNumber: '',
  licenseDate: '',
}

// Mêmes règles que le modèle User du back (qui revérifie de toute façon)
function validate(values) {
  const errors = {}
  if (!values.firstName.trim()) errors.firstName = 'Le prénom est obligatoire'
  if (!values.lastName.trim()) errors.lastName = 'Le nom est obligatoire'
  if (!values.email.trim()) errors.email = 'L’email est obligatoire'
  else if (!values.email.includes('@')) errors.email = 'Adresse email invalide'
  if (values.password.length < 8) errors.password = 'Le mot de passe doit contenir au moins 8 caractères'
  if (values.confirmPassword !== values.password) errors.confirmPassword = 'Les deux mots de passe ne correspondent pas'
  if (values.licenseDate && values.licenseDate > new Date().toISOString().slice(0, 10)) {
    errors.licenseDate = 'La date de permis ne peut pas être dans le futur'
  }
  return errors
}

// Réponse 422 / 409 de l'API : { errors: { champ: [messages] } } → { champ: premier message }
function firstMessages(errorsByField) {
  return Object.fromEntries(Object.entries(errorsByField ?? {}).map(([field, messages]) => [field, messages[0]]))
}

// Un champ du formulaire avec son libellé et son message d'erreur
// (type="password" : champ avec le bouton pour afficher le mot de passe)
function Field({ id, label, error, hint, type, ...inputProps }) {
  const FieldInput = type === 'password' ? PasswordInput : Input
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <FieldInput id={id} type={type} aria-invalid={Boolean(error)} {...inputProps} />
      {error ? <p className="text-sm text-destructive">{error}</p> : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export default function Register() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Déjà connecté : pas besoin de créer un compte
  if (user) return <Navigate to="/" replace />

  // Un seul gestionnaire pour tous les champs : le name de l'input indique la clé à modifier
  function handleChange(event) {
    const { name, value } = event.currentTarget
    setValues((previous) => ({ ...previous, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setApiError('')
    const formErrors = validate(values)
    setErrors(formErrors)
    if (Object.keys(formErrors).length > 0) return

    setIsSubmitting(true)
    try {
      // confirmPassword reste dans le front ; les champs de permis vides ne sont pas envoyés
      await apiFetch('/users', {
        method: 'POST',
        body: {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
          password: values.password,
          licenseNumber: values.licenseNumber.trim() || undefined,
          licenseDate: values.licenseDate || undefined,
        },
      })
      // Compte créé : on connecte directement l'utilisateur, sans lui faire retaper ses identifiants
      await login(values.email.trim(), values.password)
      navigate('/', { replace: true })
    } catch (error) {
      if (error.status === 422 || error.status === 409) {
        // Erreurs par champ (email déjà utilisé, mot de passe trop court…) : affichées sous chaque champ
        setErrors(firstMessages(error.data?.errors))
      } else {
        setApiError(error.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      }
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Inscription</CardTitle>
          <CardDescription>Créez votre compte sur MotoLuxe pour réserver une moto.</CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4">
            {apiError && (
              <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {apiError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="firstName" name="firstName" label="Prénom" autoComplete="given-name" value={values.firstName} onChange={handleChange} error={errors.firstName} />
              <Field id="lastName" name="lastName" label="Nom" autoComplete="family-name" value={values.lastName} onChange={handleChange} error={errors.lastName} />
            </div>

            <Field id="email" name="email" type="email" label="Email" autoComplete="email" value={values.email} onChange={handleChange} error={errors.email} />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="password" name="password" type="password" label="Mot de passe" autoComplete="new-password" value={values.password} onChange={handleChange} error={errors.password} hint="8 caractères minimum" />
              <Field id="confirmPassword" name="confirmPassword" type="password" label="Confirmation du mot de passe" autoComplete="new-password" value={values.confirmPassword} onChange={handleChange} error={errors.confirmPassword} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="licenseNumber" name="licenseNumber" label="N° de permis" value={values.licenseNumber} onChange={handleChange} error={errors.licenseNumber} hint="Facultatif" />
              <Field id="licenseDate" name="licenseDate" type="date" label="Date du permis A" value={values.licenseDate} onChange={handleChange} error={errors.licenseDate} hint="Nécessaire pour réserver" />
            </div>
          </CardContent>

          <CardFooter className="mt-6 flex flex-col gap-4">
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Création du compte…' : 'Créer mon compte'}
            </Button>
            <p className="text-sm text-muted-foreground">
              Déjà inscrit ?{' '}
              <Link to="/login" className="text-primary hover:underline">
                Connectez-vous
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
