import { useState, type FormEvent } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { continueWith, deleteAccount, sendCode, signOut, verifyCode, type Provider } from '../../sync/account'

export default function SyncDialog({ open, setOpen, email }: { open: boolean; setOpen: (open: boolean) => void; email: string | undefined }) {
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const attempt = async (run: () => Promise<void>) => {
    setBusy(true)
    setError(undefined)
    try {
      await run()
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  const submitEmail = (event: FormEvent) => {
    event.preventDefault()
    void attempt(async () => {
      await sendCode(address.trim())
      setSent(true)
    })
  }

  const submitCode = (event: FormEvent) => {
    event.preventDefault()
    void attempt(async () => {
      await verifyCode(address.trim(), code.trim())
      setSent(false)
      setCode('')
    })
  }

  const oauth = (provider: Provider) => void attempt(() => continueWith(provider))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sync-dialog">
        <DialogTitle className="serif sync-title">Sync</DialogTitle>
        {email !== undefined ? (
          <div className="sync-stack">
            <p className="muted">{email}</p>
            {confirmingDelete ? (
              <>
                <p>Delete the account and everything synced to it? This device keeps its books and words.</p>
                <button className="primary" disabled={busy} onClick={() => void attempt(deleteAccount)}>
                  Delete account
                </button>
                <button className="quiet" onClick={() => setConfirmingDelete(false)}>
                  Keep it
                </button>
              </>
            ) : (
              <>
                <button className="ghost" disabled={busy} onClick={() => void attempt(signOut)}>
                  Sign out
                </button>
                <button className="quiet" onClick={() => setConfirmingDelete(true)}>
                  Delete account
                </button>
              </>
            )}
          </div>
        ) : sent ? (
          <form className="sync-stack" onSubmit={submitCode}>
            <p className="muted">Enter the code sent to {address.trim()}</p>
            <input
              className="sync-input code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              aria-label="Code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            />
            <button className="primary" disabled={busy || code.length !== 6}>
              Continue
            </button>
            <button type="button" className="quiet" onClick={() => setSent(false)}>
              Use another email
            </button>
          </form>
        ) : (
          <div className="sync-stack">
            <p className="muted">Keep your books and words on every device.</p>
            <button className="ghost" disabled={busy} onClick={() => oauth('apple')}>
              Continue with Apple
            </button>
            <button className="ghost" disabled={busy} onClick={() => oauth('google')}>
              Continue with Google
            </button>
            <form className="sync-stack" onSubmit={submitEmail}>
              <input
                className="sync-input"
                type="email"
                autoComplete="email"
                placeholder="Email"
                aria-label="Email"
                required
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
              <button className="primary" disabled={busy || !address.includes('@')}>
                Send a code
              </button>
            </form>
          </div>
        )}
        {error && <p className="sync-error small">{error}</p>}
      </DialogContent>
    </Dialog>
  )
}

function message(failure: unknown): string {
  if (!navigator.onLine) return 'You’re offline.'
  const text = failure instanceof Error ? failure.message : ''
  if (/token|otp|expired|invalid/i.test(text)) return 'That code didn’t work. Try again.'
  return 'Something went wrong. Try again.'
}
