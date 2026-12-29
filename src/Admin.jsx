import { useEffect, useState } from 'react'
import { api, API_URL } from './api.js'
import { ADMIN_PASSWORD, DEFAULT_PRODUCTS, fmt, getPhones } from './data.js'

const PRESET_IMAGES = ['p5d', 'rozh', 'moroz', 'skazka', 'lavina', 'zhanazhyl', 'almaty', 'p3d', 'yarkih', 'raketa', 'tutan', 'surpriz', 'snegovik', 'hero', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'].map((n) => `/img/${n}.jpg`)
const isLocal = (id) => String(id).startsWith('local-')
const strip = ({ id, ...rest }) => rest

export default function Admin({ onClose, products, setProducts, settings, setSettings, remote, reload }) {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem('alau_admin') === '1')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState(false)
  const [tab, setTab] = useState('products')

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  const login = (e) => {
    e.preventDefault()
    if (pass === ADMIN_PASSWORD) { setAuthed(true); sessionStorage.setItem('alau_admin', '1') }
    else { setErr(true); setTimeout(() => setErr(false), 600) }
  }

  if (!authed) {
    return (
      <div className="modal-wrap" onClick={onClose}>
        <form className={'login' + (err ? ' shake' : '')} onClick={(e) => e.stopPropagation()} onSubmit={login}>
          <div className="login-ic">🔐</div>
          <h3>Панель администратора</h3>
          <p>Введите пароль для входа</p>
          <input type="password" autoFocus value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Пароль" />
          {err && <div className="err">Неверный пароль</div>}
          <button className="btn btn-fire full" type="submit">Войти</button>
          <button type="button" className="link" onClick={onClose}>Отмена</button>
        </form>
      </div>
    )
  }

  return (
    <div className="modal-wrap admin-wrap">
      <div className="admin">
        <div className="admin-head">
          <div className="admin-title"><span className="logo-mark">✦</span> Админ-панель · Алау Арыс</div>
          <div className="admin-tabs">
            {[['products', '🎆 Товары и цены'], ['settings', '⚙️ Контакты и тексты'], ['orders', '🧾 Заказы'], ['db', '🗄️ База данных']].map(([k, v]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}</button>
            ))}
          </div>
          <div className="admin-head-r">
            <button className="link" onClick={() => { sessionStorage.removeItem('alau_admin'); setAuthed(false) }}>Выйти</button>
            <button className="x" onClick={onClose}>✕</button>
          </div>
        </div>
        <div className="admin-body">
          {tab === 'products' && <ProductsTab {...{ products, setProducts, remote, reload }} />}
          {tab === 'settings' && <SettingsTab {...{ settings, setSettings, remote, reload }} />}
          {tab === 'orders' && <OrdersTab remote={remote} />}
          {tab === 'db' && <DbTab remote={remote} reload={reload} />}
        </div>
      </div>
    </div>
  )
}

function useToast() {
  const [msg, setMsg] = useState(null)
  const show = (text, type = 'ok') => { setMsg({ text, type }); setTimeout(() => setMsg(null), 3500) }
  const node = msg && <div className={'toast t-' + msg.type}>{msg.text}</div>
  return [node, show]
}

function ProductsTab({ products, setProducts, remote, reload }) {
  const [draft, setDraft] = useState(() => products.map((p) => ({ ...p })))
  const [deleted, setDeleted] = useState([])
  const [saving, setSaving] = useState(false)
  const [picker, setPicker] = useState(null)
  const [toast, show] = useToast()
  const canRemote = remote.products === 'ok' || remote.products === 'empty'

  const upd = (i, k, v) => setDraft((d) => d.map((p, j) => (j === i ? { ...p, [k]: v } : p)))
  const del = (i) => {
    if (!confirm(`Удалить «${draft[i].nameRu}»?`)) return
    const p = draft[i]
    if (!isLocal(p.id)) setDeleted((x) => [...x, p.id])
    setDraft((d) => d.filter((_, j) => j !== i))
  }
  const addNew = () => setDraft((d) => [...d, {
    id: 'local-' + Date.now(), nameRu: 'Новый салют', nameKz: 'Жаңа салют', shots: 10, unit: 'volley', price: 5000,
    image: '/img/hero.jpg', badge: 'new', inStock: true, descRu: '', descKz: '',
  }])
  const move = (i, dir) => setDraft((d) => { const n = [...d]; const j = i + dir; if (j < 0 || j >= n.length) return d; [n[i], n[j]] = [n[j], n[i]]; return n })

  const saveAll = async () => {
    setSaving(true)
    const clean = draft.map((p) => ({ ...p, price: Number(p.price) || 0, shots: Number(p.shots) || 0 }))
    if (!canRemote) {
      setProducts(clean)
      setDraft(clean)
      setDeleted([])
      setSaving(false)
      show('Сохранено только в этом браузере — база mokky не подключена (см. вкладку «База данных»)', 'warn')
      return
    }
    try {
      for (const id of deleted) await api.remove('products', id)
      const result = []
      for (const p of clean) {
        if (isLocal(p.id)) result.push(await api.create('products', strip(p)))
        else {
          const orig = products.find((x) => x.id === p.id)
          result.push(JSON.stringify(orig) === JSON.stringify(p) ? p : await api.update('products', p.id, strip(p)))
        }
      }
      // Порядок: mokky отдаёт по id, поэтому храним порядок полем order
      const ordered = []
      for (let i = 0; i < result.length; i++) {
        if (result[i].order !== i) ordered.push(await api.update('products', result[i].id, { order: i }))
        else ordered.push(result[i])
      }
      setProducts(ordered)
      setDraft(ordered.map((p) => ({ ...p })))
      setDeleted([])
      show('✓ Сохранено в базу mokky.dev — сайт обновлён')
      reload()
    } catch (e) {
      show('Ошибка сохранения: ' + e.message, 'err')
    }
    setSaving(false)
  }

  const dirty = deleted.length > 0 || JSON.stringify(draft) !== JSON.stringify(products)

  return (
    <div>
      <div className="admin-bar">
        <div>
          <h3>Товары ({draft.length})</h3>
          <p className="muted">Меняйте названия, цены, количество залпов и фото. Затем нажмите «Сохранить».</p>
        </div>
        <div className="admin-bar-r">
          <StatusPill state={remote.products} />
          <button className="btn btn-ghost sm" onClick={addNew}>+ Добавить товар</button>
          <button className="btn btn-fire sm" disabled={saving || !dirty} onClick={saveAll}>{saving ? 'Сохраняю…' : dirty ? '💾 Сохранить' : '✓ Всё сохранено'}</button>
        </div>
      </div>
      {remote.products === 'empty' && isLocal(draft[0]?.id) && (
        <div className="note">База подключена, но товаров в ней ещё нет. Нажмите <b>«Сохранить»</b> — все {draft.length} товаров загрузятся в mokky.dev.</div>
      )}
      <div className="p-list">
        {draft.map((p, i) => (
          <div className="p-row" key={p.id}>
            <div className="p-img" onClick={() => setPicker(i)} title="Сменить фото">
              <img src={p.image} alt="" onError={(e) => { e.currentTarget.src = '/img/hero.jpg' }} />
              <span>📷</span>
            </div>
            <div className="p-fields">
              <label>Название (RU)<input value={p.nameRu} onChange={(e) => upd(i, 'nameRu', e.target.value)} /></label>
              <label>Атауы (ҚАЗ)<input value={p.nameKz} onChange={(e) => upd(i, 'nameKz', e.target.value)} /></label>
              <label className="sm">Цена, ₸<input type="number" min="0" step="500" value={p.price} onChange={(e) => upd(i, 'price', e.target.value)} /></label>
              <label className="sm">Кол-во<input type="number" min="1" value={p.shots} onChange={(e) => upd(i, 'shots', e.target.value)} /></label>
              <label className="sm">Тип
                <select value={p.unit} onChange={(e) => upd(i, 'unit', e.target.value)}>
                  <option value="volley">залпов</option><option value="shot">выстрелов</option><option value="pcs">штук</option>
                </select>
              </label>
              <label className="sm">Метка
                <select value={p.badge || ''} onChange={(e) => upd(i, 'badge', e.target.value)}>
                  <option value="">—</option><option value="hit">Хит</option><option value="new">Новинка</option><option value="premium">Премиум</option>
                </select>
              </label>
              <label className="wide">Описание (RU)<input value={p.descRu || ''} onChange={(e) => upd(i, 'descRu', e.target.value)} /></label>
              <label className="wide">Сипаттама (ҚАЗ)<input value={p.descKz || ''} onChange={(e) => upd(i, 'descKz', e.target.value)} /></label>
            </div>
            <div className="p-side">
              <label className="switch"><input type="checkbox" checked={p.inStock !== false} onChange={(e) => upd(i, 'inStock', e.target.checked)} /><span />{p.inStock !== false ? 'В наличии' : 'Нет'}</label>
              <div className="p-price">{fmt(p.price)}</div>
              <div className="p-actions">
                <button onClick={() => move(i, -1)} title="Выше">↑</button>
                <button onClick={() => move(i, 1)} title="Ниже">↓</button>
                <button className="danger" onClick={() => del(i)} title="Удалить">🗑</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {picker !== null && (
        <div className="modal-wrap" onClick={() => setPicker(null)}>
          <div className="picker" onClick={(e) => e.stopPropagation()}>
            <h3>Фото для «{draft[picker].nameRu}»</h3>
            <div className="picker-grid">
              {PRESET_IMAGES.map((src) => (
                <img key={src} src={src} alt="" className={draft[picker].image === src ? 'on' : ''} onClick={() => { upd(picker, 'image', src); setPicker(null) }} />
              ))}
            </div>
            <label>Или вставьте ссылку на своё фото
              <input value={draft[picker].image} onChange={(e) => upd(picker, 'image', e.target.value)} placeholder="https://..." />
            </label>
            <button className="btn btn-fire sm" onClick={() => setPicker(null)}>Готово</button>
          </div>
        </div>
      )}
      {toast}
    </div>
  )
}

function SettingsTab({ settings, setSettings, remote, reload }) {
  const [d, setD] = useState(() => ({ ...settings, phones: getPhones(settings).map((p) => ({ ...p })) }))
  const [saving, setSaving] = useState(false)
  const [toast, show] = useToast()
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }))
  const setPhone = (i, k, v) => setD((x) => ({ ...x, phones: x.phones.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }))
  const addPhone = () => setD((x) => ({ ...x, phones: [...x.phones, { number: '', name: '', wa: false }] }))
  const delPhone = (i) => setD((x) => ({ ...x, phones: x.phones.filter((_, j) => j !== i) }))
  const movePhone = (i, dir) => setD((x) => { const n = [...x.phones]; const j = i + dir; if (j < 0 || j >= n.length) return x; [n[i], n[j]] = [n[j], n[i]]; return { ...x, phones: n } })

  const save = async () => {
    setSaving(true)
    const { phone, ...rest } = d
    const payload = { ...rest, phones: d.phones.map((p) => ({ ...p, number: p.number.trim(), name: (p.name || '').trim() })).filter((p) => p.number) }
    try {
      if (remote.settings === 'ok' && d.id) setSettings(await api.update('settings', d.id, strip(payload)))
      else if (remote.settings === 'ok' || remote.settings === 'empty') {
        const list = await api.list('settings')
        setSettings(list.length ? await api.update('settings', list[0].id, strip(payload)) : await api.create('settings', strip(payload)))
      } else { setSettings(payload); show('Сохранено только в этом браузере — ресурс settings в mokky не создан', 'warn'); setSaving(false); return }
      show('✓ Контакты сохранены в базу')
      reload()
    } catch (e) { show('Ошибка: ' + e.message, 'err') }
    setSaving(false)
  }

  const F = ({ k, label, wide }) => (
    <label className={wide ? 'wide' : ''}>{label}<input value={d[k] || ''} onChange={(e) => set(k, e.target.value)} /></label>
  )

  return (
    <div>
      <div className="admin-bar">
        <div><h3>Контакты и тексты</h3><p className="muted">Отображаются в шапке, блоке контактов и бегущей строке.</p></div>
        <div className="admin-bar-r">
          <StatusPill state={remote.settings} />
          <button className="btn btn-fire sm" disabled={saving} onClick={save}>{saving ? 'Сохраняю…' : '💾 Сохранить'}</button>
        </div>
      </div>
      <div className="s-grid">
        <div className="wide phones-edit">
          <div className="phones-head">
            <b>Телефоны ({d.phones.length})</b>
            <span className="muted">Первый номер — основной (кнопка «Позвонить» вверху сайта)</span>
          </div>
          {d.phones.map((p, i) => (
            <div className="phone-row" key={i}>
              <span className="phone-n">{i + 1}</span>
              <input value={p.number} placeholder="+7 700 123 45 67" inputMode="tel" onChange={(e) => setPhone(i, 'number', e.target.value)} />
              <input value={p.name || ''} placeholder="Подпись (напр. Ельдос, магазин)" onChange={(e) => setPhone(i, 'name', e.target.value)} />
              <div className="phone-flags">
                <label className="switch"><input type="checkbox" checked={!!p.wa} onChange={(e) => setPhone(i, 'wa', e.target.checked)} /><span />WhatsApp</label>
                <label className="switch"><input type="checkbox" checked={!!p.tg} onChange={(e) => setPhone(i, 'tg', e.target.checked)} /><span />Telegram</label>
              </div>
              <div className="p-actions">
                <button type="button" onClick={() => movePhone(i, -1)} title="Выше">↑</button>
                <button type="button" onClick={() => movePhone(i, 1)} title="Ниже">↓</button>
                <button type="button" className="danger" onClick={() => delPhone(i)} title="Удалить">🗑</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-ghost sm" onClick={addPhone}>+ Добавить номер</button>
        </div>
        {F({ k: 'whatsapp', label: 'WhatsApp для заказов из корзины (только цифры, напр. 77001234567)' })}
        {F({ k: 'instagram', label: 'Instagram (логин без @)' })}
        {F({ k: 'siteUrl', label: 'Адрес сайта для QR-кода (напр. https://alau-arys.vercel.app)' })}
        {F({ k: 'addressRu', label: 'Адрес (RU)' })}
        {F({ k: 'addressKz', label: 'Мекенжай (ҚАЗ)' })}
        {F({ k: 'hoursRu', label: 'Режим работы (RU)' })}
        {F({ k: 'hoursKz', label: 'Жұмыс уақыты (ҚАЗ)' })}
        {F({ k: 'promoRu', label: 'Бегущая строка / акция (RU) — пусто = скрыть', wide: true })}
        {F({ k: 'promoKz', label: 'Жүгірмелі жол / акция (ҚАЗ)', wide: true })}
      </div>
      {toast}
    </div>
  )
}

function OrdersTab({ remote }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState(null)
  const load = () => api.list('orders').then((o) => setOrders([...o].reverse())).catch((e) => setError(e.status === 404 ? 'missing' : e.message))
  useEffect(() => { load() }, [])

  const toggle = async (o) => {
    const status = o.status === 'done' ? 'new' : 'done'
    await api.update('orders', o.id, { status }); setOrders((l) => l.map((x) => (x.id === o.id ? { ...x, status } : x)))
  }
  const del = async (o) => { if (!confirm('Удалить заказ #' + o.id + '?')) return; await api.remove('orders', o.id); setOrders((l) => l.filter((x) => x.id !== o.id)) }

  if (error === 'missing') return <div className="note">Чтобы видеть заказы здесь, создайте в mokky.dev ресурс <b>orders</b> (см. вкладку «База данных»). Заказы и без этого приходят вам в WhatsApp.</div>
  if (error) return <div className="note">Ошибка загрузки: {error}</div>
  if (!orders) return <div className="muted">Загрузка…</div>
  const sum = orders.filter((o) => o.status !== 'done').reduce((s, o) => s + Number(o.total || 0), 0)
  return (
    <div>
      <div className="admin-bar">
        <div><h3>Заказы ({orders.length})</h3><p className="muted">Новых на сумму {fmt(sum)}</p></div>
        <div className="admin-bar-r"><StatusPill state={remote.orders} /><button className="btn btn-ghost sm" onClick={load}>↻ Обновить</button></div>
      </div>
      {orders.length === 0 && <div className="empty">🧾<p>Заказов пока нет</p></div>}
      <div className="o-list">
        {orders.map((o) => (
          <div className={'o-card' + (o.status === 'done' ? ' done' : '')} key={o.id}>
            <div className="o-top">
              <b>#{o.id} · {o.name || 'Без имени'}</b>
              <span>{o.phone && <a href={'tel:' + o.phone}>{o.phone}</a>}</span>
              <span className="muted">{o.createdAt ? new Date(o.createdAt).toLocaleString('ru-RU') : ''}</span>
            </div>
            <ul>{(o.items || []).map((it, i) => <li key={i}>{it.name} × {it.qty} — {fmt(it.qty * it.price)}</li>)}</ul>
            <div className="o-foot">
              <b>{fmt(o.total)}</b>
              <div>
                <button className="btn btn-ghost sm" onClick={() => toggle(o)}>{o.status === 'done' ? '↺ Вернуть' : '✓ Выполнен'}</button>
                <button className="btn btn-ghost sm danger" onClick={() => del(o)}>🗑</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function DbTab({ remote, reload }) {
  const [busy, setBusy] = useState(false)
  const [toast, show] = useToast()
  const reset = async () => {
    if (!confirm('Удалить все товары из базы и загрузить стартовый список из 13 салютов?')) return
    setBusy(true)
    try {
      const list = await api.list('products')
      for (const p of list) await api.remove('products', p.id)
      for (let i = 0; i < DEFAULT_PRODUCTS.length; i++) await api.create('products', { ...DEFAULT_PRODUCTS[i], order: i })
      show('✓ Стартовые товары загружены'); reload()
    } catch (e) { show('Ошибка: ' + e.message, 'err') }
    setBusy(false)
  }
  return (
    <div className="db">
      <h3>Подключение к mokky.dev</h3>
      <p className="muted">API: <code>{API_URL}</code></p>
      <div className="db-rows">
        {[['products', 'Товары'], ['settings', 'Контакты и тексты'], ['orders', 'Заказы']].map(([k, v]) => (
          <div className="db-row" key={k}><code>/{k}</code><span>{v}</span><StatusPill state={remote[k]} /></div>
        ))}
      </div>
      <div className="note">
        <b>Как подключить базу (один раз):</b>
        <ol>
          <li>Откройте свой проект <b>alau</b> на mokky.dev.</li>
          <li>Нажмите <b>Create a resource</b> и создайте 3 ресурса с типом <b>Array</b> (массив): <code>products</code>, <code>settings</code>, <code>orders</code>. Содержимое — пустой массив <code>[]</code>.</li>
          <li>Вернитесь сюда, нажмите «Проверить», затем во вкладке «Товары» нажмите «Сохранить» — все товары загрузятся в базу.</li>
        </ol>
      </div>
      <div className="admin-bar-r">
        <button className="btn btn-ghost sm" onClick={reload}>↻ Проверить подключение</button>
        <button className="btn btn-ghost sm danger" disabled={busy || remote.products === 'missing'} onClick={reset}>{busy ? 'Загружаю…' : 'Сбросить товары к стартовым'}</button>
      </div>
      {toast}
    </div>
  )
}

function StatusPill({ state }) {
  const map = {
    ok: ['ok', '● Подключено'], empty: ['ok', '● Подключено (пусто)'], loading: ['wait', '● Проверка…'],
    missing: ['warn', '● Ресурс не создан'], error: ['err', '● Нет связи'],
  }
  const [c, l] = map[state] || map.loading
  return <span className={'pill p-' + c}>{l}</span>
}
