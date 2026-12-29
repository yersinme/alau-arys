import { useEffect, useMemo, useState } from 'react'
import Fireworks from './Fireworks.jsx'
import Admin from './Admin.jsx'
import { QrModal, PriceListModal } from './Modals.jsx'
import { api, cache } from './api.js'
import { DEFAULT_PRODUCTS, DEFAULT_SETTINGS, I18N, plural, fmt, getPhones, telHref, waHref, tgHref } from './data.js'

// Старые настройки с одним полем phone превращаем в список phones
const normSettings = (s = {}) => ({ ...DEFAULT_SETTINGS, ...s, phones: Array.isArray(s.phones) ? s.phones : s.phone ? [{ number: s.phone, name: '', wa: true }] : DEFAULT_SETTINGS.phones })

const withIds = (list) => list.map((p, i) => ({ id: 'local-' + (i + 1), ...p }))

export default function App() {
  const [lang, setLang] = useState(() => cache.get('lang', 'ru'))
  const t = I18N[lang]
  const [products, setProducts] = useState(() => cache.get('products', withIds(DEFAULT_PRODUCTS)))
  const [settings, setSettings] = useState(() => normSettings(cache.get('settings', {})))
  const [remote, setRemote] = useState({ products: 'loading', settings: 'loading', orders: 'loading' })
  const [cart, setCart] = useState(() => cache.get('cart', {}))
  const [cartOpen, setCartOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => { cache.set('lang', lang); document.documentElement.lang = lang === 'kz' ? 'kk' : 'ru' }, [lang])
  useEffect(() => { cache.set('cart', cart) }, [cart])
  useEffect(() => { cache.set('products', products) }, [products])
  useEffect(() => { cache.set('settings', settings) }, [settings])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Загрузка из mokky
  const load = async () => {
    try {
      const list = await api.list('products')
      setRemote((r) => ({ ...r, products: list.length ? 'ok' : 'empty' }))
      if (list.length) setProducts([...list].sort((a, b) => (a.order ?? 999 + a.id) - (b.order ?? 999 + b.id)))
    } catch (e) { setRemote((r) => ({ ...r, products: e.status === 404 ? 'missing' : 'error' })) }
    try {
      const s = await api.list('settings')
      setRemote((r) => ({ ...r, settings: s.length ? 'ok' : 'empty' }))
      if (s.length) setSettings(normSettings(s[0]))
    } catch (e) { setRemote((r) => ({ ...r, settings: e.status === 404 ? 'missing' : 'error' })) }
    try { await api.list('orders'); setRemote((r) => ({ ...r, orders: 'ok' })) }
    catch (e) { setRemote((r) => ({ ...r, orders: e.status === 404 ? 'missing' : 'error' })) }
  }
  useEffect(() => { load() }, [])

  // Плавное появление блоков. MutationObserver подхватывает и элементы,
  // которые появились позже (например, карточки после смены фильтра).
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
    }), { threshold: 0.12 })
    const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el))
    scan()
    let queued = false
    const mo = new MutationObserver(() => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => { queued = false; scan() })
    })
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    return () => { io.disconnect(); mo.disconnect() }
  }, [])

  const name = (p) => (lang === 'kz' ? p.nameKz || p.nameRu : p.nameRu)
  const desc = (p) => (lang === 'kz' ? p.descKz || p.descRu : p.descRu)
  const unitText = (p) => `${p.shots} ${plural(p.shots, t.units[p.unit] || t.units.volley)}`

  const add = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }))
  const setQty = (id, q) => setCart((c) => { const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = q; return n })
  const cartItems = Object.entries(cart).map(([id, qty]) => ({ p: products.find((x) => String(x.id) === id), qty })).filter((x) => x.p)
  const cartCount = cartItems.reduce((s, x) => s + x.qty, 0)
  const cartTotal = cartItems.reduce((s, x) => s + x.qty * Number(x.p.price), 0)

  const totalShots = products.reduce((s, p) => s + Number(p.shots || 0), 0)
  const minPrice = products.length ? Math.min(...products.map((p) => Number(p.price))) : 0

  const go = (id) => { setMenuOpen(false); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }
  const phones = getPhones(settings)
  const tel = telHref(phones[0]?.number)
  const tgPhone = phones.find((p) => p.tg)
  const wa = 'https://wa.me/' + (settings.whatsapp || '').replace(/\D/g, '')

  return (
    <>
      <header className={'header' + (scrolled ? ' scrolled' : '')}>
        <div className="container header-in">
          <a className="logo" href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            <span className="logo-mark">✦</span>
            <span><b>АЛАУ АРЫС</b><small>{lang === 'kz' ? 'фирмасы' : 'фирмасы'}</small></span>
          </a>
          <nav className={'nav' + (menuOpen ? ' open' : '')}>
            {Object.entries(t.nav).map(([k, v]) => <button key={k} onClick={() => go(k)}>{v}</button>)}
          </nav>
          <div className="header-actions">
            <button className="hdr-btn" onClick={() => setQrOpen(true)} aria-label="QR" title="QR"><QrIcon /><span>QR</span></button>
            <button className="hdr-btn" onClick={() => setListOpen(true)} aria-label="List" title="List"><ListIcon /><span>List</span></button>
            <div className="lang">
              <button className={lang === 'ru' ? 'on' : ''} onClick={() => setLang('ru')}>RU</button>
              <button className={lang === 'kz' ? 'on' : ''} onClick={() => setLang('kz')}>ҚАЗ</button>
            </div>
            <button className="cart-btn" onClick={() => setCartOpen(true)} aria-label={t.cart}>
              <CartIcon />{cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </button>
            <button className="burger" onClick={() => setMenuOpen((v) => !v)} aria-label="menu"><span /><span /><span /></button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-bg" />
          <div className="stars" />
          <Fireworks />
          <div className="container hero-in">
            <div className="hero-tag">{t.heroTag}</div>
            <h1 className="hero-title">
              <span>{t.heroTitle1}</span>
              <span className="grad">{t.heroTitle2}</span>
            </h1>
            <p className="hero-text">{t.heroText}</p>
            <div className="hero-btns">
              <button className="btn btn-fire" onClick={() => go('catalog')}>{t.heroBtn} <span>→</span></button>
              <a className="btn btn-ghost" href={tel}>📞 {t.heroBtn2}</a>
              <a className="btn btn-wa" href={wa} target="_blank" rel="noreferrer"><WaIcon /> {t.writeWa}</a>
            </div>
            <Countdown t={t} />
          </div>
          <div className="scroll-hint" onClick={() => go('catalog')}><span /></div>
        </section>

        {(lang === 'kz' ? settings.promoKz : settings.promoRu) && (
          <div className="marquee"><div className="marquee-track">
            {Array.from({ length: 6 }).map((_, i) => <span key={i}>{lang === 'kz' ? settings.promoKz : settings.promoRu}<i>✦</i></span>)}
          </div></div>
        )}

        <section className="stats container">
          <div className="stat reveal"><b>{products.length}</b><span>{t.statProducts}</span></div>
          <div className="stat reveal"><b>{totalShots}+</b><span>{t.statShots}</span></div>
          <div className="stat reveal"><b>{fmt(minPrice)}</b><span>{t.statFrom}</span></div>
        </section>

        <Catalog {...{ t, products, name, desc, unitText, add, cart }} />

        <section id="why" className="section container">
          <h2 className="section-title reveal">{t.whyTitle}</h2>
          <div className="why-grid">
            {t.why.map(([ic, h, p], i) => (
              <div className="why-card reveal" key={i} style={{ transitionDelay: i * 80 + 'ms' }}>
                <div className="why-ic">{ic}</div><h3>{h}</h3><p>{p}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="gallery">
          <h2 className="section-title reveal container">{t.galleryTitle}</h2>
          <div className="gallery-grid">
            {['g1', 'hero', 'g2', 'g3', 'g4', 'g5', 'g6'].map((g, i) => (
              <div key={g} className={'g-item reveal g' + i}><img src={`/img/${g}.jpg`} alt="" loading="lazy" /></div>
            ))}
          </div>
        </section>

        <section id="safety" className="section container">
          <div className="safety reveal">
            <div className="safety-head"><span className="safety-ic">⚠️</span><h2>{t.safetyTitle}</h2></div>
            <ol>{t.safety.map((s, i) => <li key={i}><span>{i + 1}</span>{s}</li>)}</ol>
          </div>
        </section>

        <section id="contacts" className="section container">
          <h2 className="section-title reveal">{t.contactsTitle}</h2>
          <div className="contacts reveal">
            <div className="contact-cards">
              <div className="contact-card phones-card"><i>📞</i><span>{phones.length > 1 ? t.phones : t.phone}</span>
                {phones.map((p, i) => (
                  <div className="phone-line" key={i}>
                    <a href={telHref(p.number)}><b>{p.number}</b>{p.name && <small>{p.name}</small>}</a>
                    <span className="msg-minis">
                      {p.wa && <a className="wa-mini" href={waHref(p.number)} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><WaIcon /></a>}
                      {p.tg && <a className="tg-mini" href={tgHref(p.number)} target="_blank" rel="noreferrer" title="Telegram" aria-label="Telegram"><TgIcon /></a>}
                    </span>
                  </div>
                ))}
              </div>
              <div className="contact-card"><i>📍</i><span>{t.address}</span><b>{lang === 'kz' ? settings.addressKz : settings.addressRu}</b></div>
              <div className="contact-card"><i>🕘</i><span>{t.hours}</span><b>{lang === 'kz' ? settings.hoursKz : settings.hoursRu}</b></div>
              {settings.instagram && <a className="contact-card" href={`https://instagram.com/${settings.instagram.replace('@', '')}`} target="_blank" rel="noreferrer"><i>📸</i><span>Instagram</span><b>@{settings.instagram.replace('@', '')}</b></a>}
            </div>
            <div className="contact-cta">
              <Fireworks density={0.6} />
              <div className="contact-cta-in">
                <h3>АЛАУ АРЫС</h3>
                <p>{t.footerText}</p>
                <div className="cta-btns">
                  <a className="btn btn-wa" href={wa} target="_blank" rel="noreferrer"><WaIcon /> {t.writeWa}</a>
                  {tgPhone && <a className="btn btn-tg" href={tgHref(tgPhone.number)} target="_blank" rel="noreferrer"><TgIcon /> {t.writeTg}</a>}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-in">
          <div className="logo"><span className="logo-mark">✦</span><span><b>АЛАУ АРЫС</b><small>фирмасы</small></span></div>
          <div className="footer-meta">
            <span>© {new Date().getFullYear()} Алау Арыс фирмасы · {t.footerText}</span>
            <span className="muted">{t.photos}</span>
          </div>
          <button className="admin-link" onClick={() => setAdminOpen(true)}>🔒 {t.admin}</button>
        </div>
      </footer>

      {cartCount > 0 && !cartOpen && (
        <button className="fab" onClick={() => setCartOpen(true)}>
          <CartIcon /> <span>{cartCount}</span> · <b>{fmt(cartTotal)}</b>
        </button>
      )}

      <Cart {...{ t, lang, open: cartOpen, onClose: () => setCartOpen(false), items: cartItems, total: cartTotal, setQty, clear: () => setCart({}), name, unitText, wa, ordersOk: remote.orders === 'ok' }} />

      {qrOpen && <QrModal t={t} settings={settings} onClose={() => setQrOpen(false)} />}
      {listOpen && <PriceListModal {...{ t, products, name, unitText, add, onClose: () => setListOpen(false) }} />}

      {adminOpen && (
        <Admin
          onClose={() => setAdminOpen(false)}
          {...{ products, setProducts, settings, setSettings, remote, reload: load }}
        />
      )}
    </>
  )
}

function Countdown({ t }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const d0 = new Date(now)
  const target = new Date(d0.getFullYear() + 1, 0, 1).getTime()
  const diff = target - now
  // Первую неделю января показываем поздравление
  if (d0.getMonth() === 0 && d0.getDate() <= 7) return <div className="countdown"><div className="cd-label">{t.happyNY}</div></div>
  const parts = [[Math.floor(diff / 864e5), t.d], [Math.floor(diff / 36e5) % 24, t.h], [Math.floor(diff / 6e4) % 60, t.m], [Math.floor(diff / 1e3) % 60, t.s]]
  return (
    <div className="countdown">
      <div className="cd-label">{t.countdown} {d0.getFullYear() + 1}</div>
      <div className="cd-row">
        {parts.map(([v, l], i) => <div className="cd-cell" key={i}><b>{String(v).padStart(2, '0')}</b><span>{l}</span></div>)}
      </div>
    </div>
  )
}

function Catalog({ t, products, name, desc, unitText, add, cart }) {
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('pop')
  const [flash, setFlash] = useState(null)

  const list = useMemo(() => {
    let l = products.filter((p) => {
      const pr = Number(p.price)
      if (filter === 'budget') return pr <= 6000
      if (filter === 'mid') return pr > 6000 && pr <= 15000
      if (filter === 'premium') return pr > 15000
      return true
    })
    if (sort === 'asc') l = [...l].sort((a, b) => a.price - b.price)
    if (sort === 'desc') l = [...l].sort((a, b) => b.price - a.price)
    return l
  }, [products, filter, sort])

  const onAdd = (p) => { add(String(p.id)); setFlash(p.id); setTimeout(() => setFlash(null), 1100) }

  return (
    <section id="catalog" className="section container">
      <div className="catalog-head reveal">
        <div>
          <h2 className="section-title">{t.catalogTitle}</h2>
          <p className="section-sub">{t.catalogText}</p>
        </div>
        <div className="controls">
          <div className="chips">
            {Object.entries(t.filters).map(([k, v]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{v}</button>)}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(t.sort).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="grid">
        {list.map((p, i) => (
          <article key={p.id} className={'card reveal' + (p.inStock === false ? ' off' : '')} style={{ transitionDelay: (i % 4) * 70 + 'ms' }}
            onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%'); e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%') }}>
            <div className="card-img">
              <img src={p.image} alt={name(p)} loading="lazy" onError={(e) => { e.currentTarget.src = '/img/hero.jpg' }} />
              {p.badge && t.badge[p.badge] && <span className={'badge b-' + p.badge}>{t.badge[p.badge]}</span>}
              <span className="shots">💥 {unitText(p)}</span>
            </div>
            <div className="card-body">
              <h3>{name(p)}</h3>
              <p>{desc(p)}</p>
              <div className="card-foot">
                <div className="price">{fmt(p.price)}</div>
                {p.inStock === false
                  ? <span className="oos">{t.outOfStock}</span>
                  : <button className={'add' + (flash === p.id ? ' done' : '')} onClick={() => onAdd(p)}>
                      {flash === p.id ? '✓ ' + t.added : <>+ {t.toCart}</>}
                      {cart[String(p.id)] > 0 && flash !== p.id && <em>{cart[String(p.id)]}</em>}
                    </button>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

function Cart({ t, lang, open, onClose, items, total, setQty, clear, name, unitText, wa, ordersOk }) {
  const [cname, setCname] = useState('')
  const [cphone, setCphone] = useState('')
  const [sent, setSent] = useState(false)

  const order = async () => {
    const lines = items.map((x) => `• ${name(x.p)} (${unitText(x.p)}) × ${x.qty} = ${fmt(x.qty * x.p.price)}`)
    const text = [t.waHello, ...lines, `${t.total}: ${fmt(total)}`, cname && `${t.yourName}: ${cname}`, cphone && `${t.yourPhone}: ${cphone}`].filter(Boolean).join('\n')
    if (ordersOk) {
      api.create('orders', {
        name: cname, phone: cphone, lang, total, status: 'new', createdAt: new Date().toISOString(),
        items: items.map((x) => ({ id: x.p.id, name: x.p.nameRu, qty: x.qty, price: Number(x.p.price) })),
      }).catch(() => {})
    }
    window.open(wa + '?text=' + encodeURIComponent(text), '_blank')
    setSent(true); clear()
    setTimeout(() => setSent(false), 5000)
  }

  return (
    <div className={'drawer-wrap' + (open ? ' open' : '')} onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h3>{t.cart}</h3>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        {sent && <div className="sent">🎉 {t.orderSent}</div>}
        {items.length === 0 ? <div className="empty">🎆<p>{t.cartEmpty}</p></div> : (
          <>
            <div className="drawer-list">
              {items.map(({ p, qty }) => (
                <div className="ci" key={p.id}>
                  <img src={p.image} alt="" />
                  <div className="ci-info"><b>{name(p)}</b><span>{unitText(p)} · {fmt(p.price)}</span></div>
                  <div className="qty">
                    <button onClick={() => setQty(String(p.id), qty - 1)}>−</button>
                    <span>{qty}</span>
                    <button onClick={() => setQty(String(p.id), qty + 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="drawer-foot">
              <input placeholder={t.yourName} value={cname} onChange={(e) => setCname(e.target.value)} />
              <input placeholder={t.yourPhone} value={cphone} onChange={(e) => setCphone(e.target.value)} inputMode="tel" />
              <div className="total"><span>{t.total}</span><b>{fmt(total)}</b></div>
              <button className="btn btn-fire full" onClick={order}>💬 {t.order}</button>
              <button className="link" onClick={clear}>{t.clear}</button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

const TgIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13 1.4 11.5c-1-.3-1.1-1 .2-1.5L20.5 2.8c.9-.3 1.7.2 1.4 1.5z"/></svg>
)
const WaIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.2C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9 1.8 1.8 2.9 4.3 2.9 6.9 0 5.4-4.4 9.8-9.8 9.8zM20.5 3.5C18.2 1.2 15.2 0 12 0 5.5 0 .1 5.3.1 11.9c0 2.1.5 4.1 1.6 5.9L0 24l6.3-1.7c1.7.9 3.7 1.4 5.7 1.4 6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.4-8.3z"/></svg>
)
const QrIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></svg>
)
const ListIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></svg>
)
const CartIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6 5 3H2" /><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /></svg>
)
