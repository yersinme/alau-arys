import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import Fireworks from './Fireworks.jsx'
import { fmt } from './data.js'

// Закрытие окна: Esc, кнопка «Назад» на телефоне, крестик, кнопка «Закрыть»
function useModal(onClose) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && closeRef.current()
    const onPop = () => closeRef.current()
    window.addEventListener('keydown', onKey)
    history.pushState({ alauModal: true }, '')
    window.addEventListener('popstate', onPop)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', onPop)
      document.body.style.overflow = ''
      if (history.state && history.state.alauModal) history.back()
    }
  }, [])
}

// Адрес для QR: из настроек админки, иначе текущий адрес сайта
export const siteUrlOf = (settings) => (settings.siteUrl || '').trim() || window.location.origin

export function QrModal({ t, settings, onClose }) {
  useModal(onClose)
  const url = siteUrlOf(settings)
  const [src, setSrc] = useState('')
  const [copied, setCopied] = useState(false)
  const isLocal = /localhost|127\.0\.0\.1|\[::1\]/.test(url)

  useEffect(() => {
    QRCode.toDataURL(url, { width: 640, margin: 1, errorCorrectionLevel: 'H', color: { dark: '#140b22', light: '#ffffff' } })
      .then(setSrc).catch(() => setSrc(''))
  }, [url])

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch {}
  }

  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
        <button className="x qr-x" onClick={onClose} aria-label="close">✕</button>
        <div className="qr-glow" />
        <h3>{t.qrTitle}</h3>
        <p className="muted">{t.qrText}</p>
        <div className="qr-frame">
          {src ? <img src={src} alt="QR" /> : <div className="qr-ph" />}
          <span className="qr-logo">✦</span>
        </div>
        <a className="qr-url" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a>
        {isLocal && <div className="qr-warn">{t.qrLocal}</div>}
        <div className="qr-btns">
          <a className="btn btn-fire sm" href={src} download="alau-arys-qr.png">⬇ {t.qrDownload}</a>
          <button className="btn btn-ghost sm" onClick={copy}>{copied ? '✓ ' + t.qrCopied : '🔗 ' + t.qrCopy}</button>
          <a className="btn btn-ghost sm" href={url} target="_blank" rel="noreferrer">↗ {t.qrOpen}</a>
        </div>
        <button className="link qr-close" onClick={onClose}>✕ {t.close}</button>
      </div>
    </div>
  )
}

export function PriceListModal({ t, products, name, unitText, add, onClose }) {
  useModal(onClose)
  const [done, setDone] = useState(null)
  const onAdd = (p) => { add(String(p.id)); setDone(p.id); setTimeout(() => setDone(null), 900) }

  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="pl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pl-bg" />
        <Fireworks density={0.5} />
        <button className="x pl-x" onClick={onClose} aria-label="close">✕</button>
        <div className="pl-in">
          <div className="pl-head">
            <span className="pl-tag">✦ АЛАУ АРЫС ✦</span>
            <h3>{t.listTitle}</h3>
            <p>{t.listSub}</p>
          </div>
          <ol className="pl-list">
            {[...products].sort((a, b) => Number(a.price) - Number(b.price)).map((p, i) => (
              <li key={p.id} className={p.inStock === false ? 'off' : ''} style={{ animationDelay: i * 35 + 'ms' }}>
                <span className="pl-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="pl-name">
                  <b>{name(p)}</b>
                  <small>{unitText(p)}{p.inStock === false ? ' · ' + t.outOfStock : ''}</small>
                </span>
                <span className="pl-dots" />
                <span className="pl-price">{fmt(p.price)}</span>
                {p.inStock !== false && (
                  <button className={'pl-add' + (done === p.id ? ' done' : '')} onClick={() => onAdd(p)} title={t.toCart}>{done === p.id ? '✓' : '+'}</button>
                )}
              </li>
            ))}
          </ol>
          <div className="pl-foot">{t.listFoot}</div>
          <button className="btn btn-ghost pl-close" onClick={onClose}>✕ {t.close}</button>
        </div>
      </div>
    </div>
  )
}
