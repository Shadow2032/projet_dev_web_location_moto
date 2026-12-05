import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatPrice } from '@/lib/reservations'

// Or un peu plus sombre que celui des boutons : vérifié lisible sur le fond noir pour des barres de graphique
const BAR_COLOR = '#c2922e'
const CHART_HEIGHT = 180
// Hauteur de la plus haute barre : on garde de la place au-dessus pour l'info-bulle et le libellé du repère
const PLOT_HEIGHT = CHART_HEIGHT - 24

// "2026-12" → "déc. 26" (court, sous les barres) ou "décembre 2026" (info-bulle, tableau)
function monthLabel(month, format = 'short') {
  const date = new Date(`${month}-01T00:00:00Z`)
  return format === 'short'
    ? date.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' })
    : date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function rentalsLabel(count) {
  return `${count} location${count > 1 ? 's' : ''}`
}

// Histogramme du chiffre d'affaires par mois (une seule série : pas de légende, le titre de la carte la nomme).
// Survol ou focus clavier d'un mois : info-bulle avec le détail. Le bouton « Tableau » affiche les mêmes données en texte
export default function RevenueChart({ data }) {
  const [activeIndex, setActiveIndex] = useState(null)
  const [showTable, setShowTable] = useState(false)
  const max = Math.max(...data.map((month) => month.revenue), 0)

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" variant="ghost" onClick={() => setShowTable(!showTable)}>
          {showTable ? 'Graphique' : 'Tableau'}
        </Button>
      </div>

      {showTable ? (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Mois</th>
              <th className="py-1 text-right font-medium">Chiffre d’affaires</th>
              <th className="py-1 text-right font-medium">Locations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((month) => (
              <tr key={month.month}>
                <td className="py-1.5 capitalize">{monthLabel(month.month, 'long')}</td>
                <td className="py-1.5 text-right">{formatPrice(month.revenue)}</td>
                <td className="py-1.5 text-right">{month.rentals}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative" onMouseLeave={() => setActiveIndex(null)}>
          {/* Lignes de repère discrètes (le maximum et la moitié) : le montant exact de chaque mois est dans l'info-bulle */}
          <div className="pointer-events-none absolute inset-x-0 top-0 text-xs text-muted-foreground" style={{ height: CHART_HEIGHT }}>
            {max > 0 &&
              [1, 0.5].map((ratio) => (
                <div key={ratio} className="absolute inset-x-0 border-t border-border/60" style={{ bottom: PLOT_HEIGHT * ratio }}>
                  <span className="absolute -top-4 left-0">{formatPrice(max * ratio)}</span>
                </div>
              ))}
          </div>

          <div className="flex items-end gap-0.5 border-b border-border" style={{ height: CHART_HEIGHT }}>
            {data.map((month, index) => {
              const height = max > 0 ? (month.revenue / max) * PLOT_HEIGHT : 0
              const isActive = activeIndex === index
              return (
                // Toute la colonne réagit au survol (cible plus grande que la barre), et au clavier (Tab)
                <div
                  key={month.month}
                  tabIndex={0}
                  role="img"
                  aria-label={`${monthLabel(month.month, 'long')} : ${formatPrice(month.revenue)}, ${rentalsLabel(month.rentals)}`}
                  className="relative flex h-full flex-1 items-end justify-center outline-none focus-visible:bg-muted/40"
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onBlur={() => setActiveIndex(null)}
                >
                  <div
                    className="w-full max-w-10 rounded-t transition-opacity"
                    style={{ height: Math.max(height, month.revenue > 0 ? 2 : 0), backgroundColor: BAR_COLOR, opacity: activeIndex === null || isActive ? 1 : 0.5 }}
                  />
                  {isActive && (
                    <div
                      className="absolute z-10 w-max rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
                      style={{ bottom: height + 8 }}
                    >
                      <p className="font-medium capitalize">{monthLabel(month.month, 'long')}</p>
                      <p>{formatPrice(month.revenue)}</p>
                      <p className="text-muted-foreground">{rentalsLabel(month.rentals)}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-1 flex gap-0.5 text-center text-xs text-muted-foreground">
            {data.map((month) => (
              <span key={month.month} className="flex-1 truncate">
                {monthLabel(month.month)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
