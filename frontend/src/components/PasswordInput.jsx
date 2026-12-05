import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/input'

// Champ mot de passe avec un bouton « œil » pour afficher ou masquer ce qu'on tape.
// Accepte les mêmes props qu'un <Input> (id, value, onChange, autoComplete…)
export default function PasswordInput({ className = '', ...inputProps }) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="relative">
      <Input {...inputProps} type={isVisible ? 'text' : 'password'} className={`pr-9 ${className}`} />
      <button
        type="button"
        className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        onClick={() => setIsVisible(!isVisible)}
        aria-label={isVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        title={isVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      >
        {isVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}
