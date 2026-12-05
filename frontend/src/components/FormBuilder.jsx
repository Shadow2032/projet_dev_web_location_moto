import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import PasswordInput from '@/components/PasswordInput'
import { cn } from '@/lib/utils'

// Liste déroulante native en thème sombre (même style que les filtres du catalogue)
const SELECT_CLASS =
  'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm [color-scheme:dark] dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground aria-invalid:border-destructive'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Valeur affichée dans le champ : toujours une chaîne (ou un booléen pour une case à cocher),
// car un <input> contrôlé ne doit jamais recevoir null
function toInputValue(field, value) {
  if (field.type === 'checkbox') return Boolean(value)
  return value === null || value === undefined ? '' : String(value)
}

// Valeur envoyée à l'API : un nombre pour les champs number, null pour un champ vide (le back attend null, pas "")
function toApiValue(field, value) {
  if (field.type === 'checkbox') return value
  // Les espaces autour d'un mot de passe en font partie : on ne les retire pas
  const text = typeof value === 'string' && field.type !== 'password' ? value.trim() : value
  if (text === '') return null
  if (field.type === 'number') return Number(text)
  return text
}

function isValidUrl(text) {
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

// Règles déclarées dans la config du champ ; renvoie le message de la première règle non respectée.
// Le back revérifie tout : cette validation sert seulement à prévenir l'utilisateur plus vite
function validateField(field, rawValue, apiValues) {
  const value = apiValues[field.name]
  if (field.type === 'checkbox') return field.validate?.(value, apiValues) ?? null
  if (value === null) return field.required ? 'Ce champ est obligatoire' : null

  if (field.type === 'number') {
    if (Number.isNaN(value)) return 'Doit être un nombre'
    if (field.integer && !Number.isInteger(value)) return 'Doit être un nombre entier'
    if (field.min !== undefined && value < field.min) return `Doit être supérieur ou égal à ${field.min}`
    if (field.max !== undefined && value > field.max) return `Doit être inférieur ou égal à ${field.max}`
  }
  if (field.type === 'email' && !EMAIL_REGEX.test(value)) return 'Adresse email invalide'
  if (field.type === 'url' && !isValidUrl(value)) return 'Adresse web invalide (http:// ou https://)'
  if (field.maxLength !== undefined && String(value).length > field.maxLength) {
    return `${field.maxLength} caractères maximum`
  }
  if (field.pattern && !field.pattern.value.test(String(rawValue))) return field.pattern.message
  return field.validate?.(value, apiValues) ?? null
}

function FieldControl({ field, value, error, onChange }) {
  const common = {
    id: field.name,
    name: field.name,
    disabled: field.disabled,
    'aria-invalid': Boolean(error),
    'aria-describedby': error || field.help ? `${field.name}-message` : undefined,
  }

  if (field.type === 'textarea') {
    return <Textarea {...common} rows={field.rows ?? 3} placeholder={field.placeholder} value={value} onChange={onChange} />
  }
  if (field.type === 'select') {
    return (
      <select {...common} className={SELECT_CLASS} value={value} onChange={onChange}>
        <option value="">{field.placeholder ?? '— Choisir —'}</option>
        {field.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }
  if (field.type === 'checkbox') {
    return <input {...common} type="checkbox" className="size-4 accent-primary" checked={value} onChange={onChange} />
  }
  // Mot de passe : même champ qu'à l'inscription, avec le bouton pour l'afficher
  if (field.type === 'password') {
    return <PasswordInput {...common} autoComplete={field.autoComplete} value={value} onChange={onChange} />
  }
  return (
    <Input
      {...common}
      type={field.type ?? 'text'}
      placeholder={field.placeholder}
      autoComplete={field.autoComplete}
      min={field.min}
      max={field.max}
      step={field.step ?? (field.type === 'number' ? 'any' : undefined)}
      value={value}
      onChange={onChange}
    />
  )
}

// Formulaire généré à partir d'une liste de champs.
// onSubmit(values) reçoit les valeurs converties pour l'API ; s'il lève une ApiError 422 (ou 409),
// chaque message est affiché sous son champ. Pour un autre objet à modifier, changer la key du composant
export default function FormBuilder({
  fields,
  initialValues = {},
  onSubmit,
  onCancel,
  submitLabel = 'Enregistrer',
  pendingLabel = 'Enregistrement…',
  cancelLabel = 'Annuler',
  className,
}) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((field) => [field.name, toInputValue(field, initialValues[field.name] ?? field.defaultValue)])),
  )
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    const { name, type, value, checked } = event.currentTarget
    setValues((previous) => ({ ...previous, [name]: type === 'checkbox' ? checked : value }))
    // L'utilisateur corrige ce champ : on retire son message d'erreur
    setErrors((previous) => ({ ...previous, [name]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const apiValues = Object.fromEntries(fields.map((field) => [field.name, toApiValue(field, values[field.name])]))
    const clientErrors = {}
    for (const field of fields) {
      const message = validateField(field, values[field.name], apiValues)
      if (message) clientErrors[field.name] = message
    }
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    setIsSubmitting(true)
    try {
      await onSubmit(apiValues)
    } catch (error) {
      const byField = error?.data?.errors
      if (byField) {
        // { champ: [messages] } → premier message sous chaque champ du formulaire ;
        // une erreur sur un champ absent du formulaire est affichée en haut
        const known = {}
        const others = []
        for (const [name, messages] of Object.entries(byField)) {
          if (fields.some((field) => field.name === name)) known[name] = messages[0]
          else others.push(messages[0])
        }
        setErrors(known)
        setFormError(others.join(' '))
      } else {
        setFormError(error?.status ? error.message : 'Impossible de joindre le serveur, réessayez plus tard')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={cn('space-y-4', className)}>
      {formError && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const error = errors[field.name]
          const message = error ?? field.help
          return (
            <div
              key={field.name}
              className={cn(
                'space-y-2',
                (field.fullWidth || field.type === 'textarea') && 'sm:col-span-2',
                field.type === 'checkbox' && 'flex items-center gap-2 space-y-0 self-end pb-1',
              )}
            >
              {field.type === 'checkbox' && (
                <FieldControl field={field} value={values[field.name]} error={error} onChange={handleChange} />
              )}
              <Label htmlFor={field.name}>
                {field.label}
                {field.required && <span className="text-primary"> *</span>}
              </Label>
              {field.type !== 'checkbox' && (
                <FieldControl field={field} value={values[field.name]} error={error} onChange={handleChange} />
              )}
              {message && (
                <p id={`${field.name}-message`} className={cn('text-sm', error ? 'text-destructive' : 'text-xs text-muted-foreground')}>
                  {message}
                </p>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {cancelLabel}
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  )
}
