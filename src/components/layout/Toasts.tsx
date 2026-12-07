import { useStore } from '../../state/store'

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  const dismissToast = useStore((s) => s.dismissToast)

  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} role="status">
          <span className="toast-msg">{t.message}</span>
          {t.undo && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => { t.undo!(); dismissToast(t.id) }}
            >
              Undo
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Dismiss notification" onClick={() => dismissToast(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  )
}