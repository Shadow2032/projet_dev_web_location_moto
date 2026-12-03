import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

// Page de démonstration du thème : elle sera remplacée par le routage
// et le layout (React Router) dans une prochaine étape.
export default function App() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 p-6">
      <div className="text-center">
        <h1 className="text-5xl font-semibold tracking-tight">
          Moto<span className="text-primary">Luxe</span>
        </h1>
        <p className="mt-2 text-muted-foreground">Location de motos de luxe</p>
      </div>

      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Ducati Panigale V4</CardTitle>
          <CardDescription>Sportive · 1 103 cm³ · 215 ch</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold">
            450 € <span className="text-sm font-normal text-muted-foreground">/ jour</span>
          </p>
        </CardContent>
        <CardFooter className="gap-2">
          <Button>Réserver</Button>
          <Button variant="outline">Voir la fiche</Button>
        </CardFooter>
      </Card>
    </main>
  )
}
