import { useEffect, useMemo, useState } from 'react';

type IconName = 'search' | 'arrow' | 'heart' | 'user' | 'menu' | 'x' | 'leaf' | 'truck' | 'shield' | 'cow' | 'milk' | 'pin' | 'weight' | 'cart' | 'check' | 'spark' | 'chevron';

type CategoryKey = 'all' | 'cow' | 'sheep' | 'goat' | 'horse' | 'camel' | 'dairy';

type Product = {
  id: number;
  title: string;
  price: number;
  weight: string;
  location: string;
  category: CategoryKey;
  image: string;
  seller: string;
  initials: string;
  note: string;
};

const ASSETS = '/images/';
const categories: Array<{ id: CategoryKey; title: string; description: string }> = [
  { id: 'cow', title: 'Үхэр', description: 'Бүх нас, жин' },
  { id: 'sheep', title: 'Хонь', description: 'Ноос, мах' },
  { id: 'goat', title: 'Ямаа', description: 'Ноос, мах' },
  { id: 'horse', title: 'Адуу', description: 'Мах, уналга' },
  { id: 'camel', title: 'Тэмээ', description: 'Ноос, сүү' },
];

// Demonstration content for the design prototype; replace with Supabase results.
const products: Product[] = [
  { id: 1, title: 'Үхрийн мах (бүтэн)', price: 2800000, weight: '450–500 кг', location: 'Хөвсгөл', category: 'cow', image: 'marketplace/product-beef.webp', seller: 'Бат-Эрдэнэ', initials: 'БЭ', note: 'Малчны өөрийн үхэр · Бүтнээр авах боломжтой' },
  { id: 2, title: 'Хонины мах (хагас)', price: 950000, weight: '120–150 кг', location: 'Архангай', category: 'sheep', image: 'marketplace/product-lamb.webp', seller: 'Ганболд', initials: 'Г', note: 'Малчны өөрийн мал · Хагас сонголттой' },
  { id: 3, title: 'Адууны мах (хагас)', price: 1600000, weight: '250–300 кг', location: 'Төв', category: 'horse', image: 'marketplace/product-horse.webp', seller: 'Энхтөр', initials: 'Э', note: 'Малчны өөрийн мал · Өвлийн идэш' },
  { id: 4, title: 'Ааруул (цагаан)', price: 25000, weight: '1 кг', location: 'Баянхонгор', category: 'dairy', image: 'marketplace/product-aaruul.webp', seller: 'Саранзаяа', initials: 'С', note: 'Сүү, цагаан идээ · Загвар бүтээгдэхүүн' },
];

function Icon({ name, size = 20, className = '', filled = false }: { name: IconName; size?: number; className?: string; filled?: boolean }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const, className };
  const paths: Record<IconName, React.ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    arrow: <><path d="M4 12h16"/><path d="m14 6 6 6-6 6"/></>,
    heart: <path d="M20.8 8.6c0 4.3-8.8 10.2-8.8 10.2S3.2 12.9 3.2 8.6a4.7 4.7 0 0 1 8.8-2.1 4.7 4.7 0 0 1 8.8 2.1Z"/>,
    user: <><circle cx="12" cy="8" r="3.3"/><path d="M5 20c.1-4 2.5-6 7-6s6.9 2 7 6"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
    x: <path d="M5 5l14 14M19 5 5 19"/>,
    leaf: <><path d="M20.5 3.5C9 3 4 8 4 14a6 6 0 0 0 6 6c6 0 11-5.5 10.5-16.5Z"/><path d="M4 20 17 7"/></>,
    truck: <><path d="M3 6h12v11H3zM15 10h3l3 3v4h-6"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></>,
    shield: <><path d="M12 2 4 6v6c0 6 3.7 8.7 8 10 4.3-1.3 8-4 8-10V6l-8-4Z"/><path d="m8.5 12 2.4 2.4 4.9-5"/></>,
    cow: <><path d="M5 7 2 4M19 7l3-3M6 6c-2 3-2 10 0 12l3 2h6l3-2c2-2 2-9 0-12C14 4 10 4 6 6Z"/><path d="M9 14c2 2 4 2 6 0M9 9h.01M15 9h.01"/></>,
    milk: <><path d="M9 2h6v4l2 3v12H7V9l2-3V2ZM8 7h8M7 12h10"/></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></>,
    weight: <><rect x="3" y="7" width="18" height="14" rx="3"/><path d="M9 7a3 3 0 1 1 6 0M8 12l4-2 4 2"/></>,
    cart: <><path d="M2 4h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
    check: <path d="m5 12 4.5 4.5L19 7"/>,
    spark: <><path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

function Brand({ hero = false }: { hero?: boolean }) {
  return <a className="brand" href="#top" aria-label="МАЛЧИН — нүүр хуудас">
    <svg className="brand-mark" viewBox={hero ? "0 0 64 36" : "0 0 54 32"} fill="none" aria-hidden="true">{hero ? <><path d="M5 17h13q7 0 7 8v3h7v-9q0-6 7-6h12q8 0 9-7" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M10 14V7M7 7h6" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></> : <path d="M2 20C8 16 13 6 19 7c6 1 8 13 16 12 6-1 8-8 17-8-7 6-10 16-20 16-10 0-12-9-18-9-4 0-8 3-12 2Z" fill="currentColor"/>}</svg>
    <span>МАЛЧИН</span>
  </a>;
}

function Header({ onSeller, onSearch }: { onSeller: () => void; onSearch: () => void }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header" id="top">
    <div className="container header-inner">
      <Brand hero />
      <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Үндсэн цэс">
        <a href="#products" onClick={() => setOpen(false)}>Өвлийн идэш</a>
        <a href="#categories" onClick={() => setOpen(false)}>Бүтээгдэхүүн <Icon name="chevron" size={17}/></a>
        <a href="#how-it-works" onClick={() => setOpen(false)}>Захиалга</a>
        <a href="#products" onClick={() => setOpen(false)}>Хадгалсан</a>
      </nav>
      <div className="header-actions">
        <button type="button" className="header-search icon-button" aria-label="Бүтээгдэхүүн хайх" onClick={onSearch}><Icon name="search" size={20}/></button>
        <button type="button" className="seller-header-button" onClick={onSeller}><Icon name="user" size={17}/> <span>Малчнаар бүртгүүлэх</span></button>
        <button type="button" className="mobile-menu icon-button" aria-label={open ? 'Цэс хаах' : 'Цэс нээх'} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? 'x' : 'menu'}/></button>
      </div>
    </div>
  </header>;
}

function Hero({ onSeller }: { onSeller: () => void }) {
  return <section className="hero" aria-labelledby="hero-title">
    <div className="hero-photo" role="img" aria-label="Монгол хөдөөгийн тал нутаг, сүү цагаан идээ, махан бүтээгдэхүүн"/>
    <div className="hero-softener"/>
    <div className="container hero-content">
      <p className="eyebrow">МАЛЧНААС ШУУД ТАНЫ ГЭРТ</p>
      <h1 id="hero-title">Монгол нутгийн <span>ШИМ <svg className="hero-mountains" viewBox="0 0 140 50" aria-hidden="true"><path d="m3 43 27-22 15 9L72 6l25 25 12-11 28 23M30 21l10 14M72 6l-6 22 10-7 21 10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round"/></svg></span></h1>
      <p className="hero-desc">Малчид өөрийн мал, цагаан идээгээ<br className="desktop-break"/> шууд санал болгож байна.</p>
      <div className="hero-cta">
        <a className="btn btn-primary" href="#products">Бүтээгдэхүүн үзэх <Icon name="arrow" size={18}/></a>
        <button className="btn btn-outline" onClick={onSeller}>Малчнаар бүртгүүлэх</button>
      </div>
      <div className="hero-benefits" aria-label="Үндсэн давуу тал">
        <div><Icon name="leaf" size={34}/><span>Малчнаас<br/>шууд</span></div>
        <div><Icon name="shield" size={34}/><span>Баталгаатай<br/>чанар</span></div>
        <div><Icon name="truck" size={34}/><span>Хүргэлт<br/>сонголттой</span></div>
      </div>
    </div>
  </section>;
}

function CategoryStrip({ active, onPick }: { active: CategoryKey; onPick: (category: CategoryKey) => void }) {
  return <section className="category-strip" id="categories" aria-label="Малын төрлүүд">
    <div className="container category-grid">
      {categories.map(cat => <button key={cat.id} className={`category-card ${active === cat.id ? 'selected' : ''}`} aria-pressed={active === cat.id} onClick={() => { onPick(cat.id); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }} type="button">
        <span className={`category-animal animal-${cat.id}`} aria-hidden="true"/>
        <span className="category-bottom"><span className="category-copy"><strong>{cat.title}</strong><small>{cat.description}</small></span><span className="category-arrow"><Icon name="arrow" size={20}/></span></span>
      </button>)}
    </div>
  </section>;
}

function DuoPromo({ onCategory }: { onCategory: (value: CategoryKey) => void }) {
  return <section className="duo-promo" aria-label="Мах болон сүү цагаан идээ">
    <div className="promo promo-meat">
      <img src={ASSETS + 'marketplace/banner-meat.webp'} alt="Үхэр, хонины шинэ махан бүтээгдэхүүн" loading="lazy" />
      <div className="promo-copy">
        <p className="eyebrow light">МАЛЧНААС ШУУД</p>
        <h2>Мах, өвлийн<br/>идэш</h2>
        <p>Малчны хотноос таны ширээнд.<br/>Шинэ мах, өвлийн идэш.</p>
        <button className="btn btn-pale" onClick={() => { onCategory('all'); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }}>Бүтээгдэхүүн үзэх <Icon name="arrow" size={16}/></button>
      </div>
    </div>
    <div className="promo promo-dairy">
      <img src={ASSETS + 'marketplace/banner-dairy.webp'} alt="Монгол сүү, ааруул, цагаан идээ" loading="lazy" />
      <div className="promo-copy">
        <p className="eyebrow">МАЛЧНААС ШУУД</p>
        <h2>Сүү, цагаан<br/>идээ</h2>
        <p>Цэвэр сүү, уламжлалт амт.<br/>Малчдын гараар бэлтгэсэн.</p>
        <button className="btn btn-outline" onClick={() => { onCategory('dairy'); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }}>Бүтээгдэхүүн үзэх <Icon name="arrow" size={16}/></button>
      </div>
    </div>
  </section>;
}

function ProductCard({ product, liked, onLike, onDetails }: { product: Product; liked: boolean; onLike: () => void; onDetails: () => void }) {
  return <article className="product-card">
    <button className="product-photo" type="button" onClick={onDetails} aria-label={`${product.title} дэлгэрэнгүй`}>
      <img src={ASSETS + product.image} alt={product.title} loading="lazy"/>
    </button>
    <button className={`favorite ${liked ? 'is-liked' : ''}`} aria-label={liked ? 'Хадгалснаас хасах' : 'Хадгалах'} aria-pressed={liked} onClick={onLike}><Icon name="heart" size={17} filled={liked}/></button>
    <div className="product-info">
      <button className="product-title" onClick={onDetails}>{product.title}</button>
      <strong className="price">{new Intl.NumberFormat('en-US').format(product.price)} ₮</strong>
      <div className="product-meta"><span><Icon name="weight" size={15}/>{product.weight}</span><span><Icon name="pin" size={15}/>{product.location}</span></div>
      <div className="product-footer"><span className="seller-avatar" aria-hidden="true">{product.initials}</span><div className="seller-name"><span>{product.seller}</span><small>Малчин · Загвар</small></div><button className="details-link" onClick={onDetails} aria-label={`${product.title} дэлгэрэнгүй`} title="Дэлгэрэнгүй"><Icon name="arrow" size={22}/></button></div>
    </div>
  </article>;
}

function Featured({ active, onCategory, onDetails, search, onSearch }: { active: CategoryKey; onCategory: (category: CategoryKey) => void; onDetails: (product: Product) => void; search: string; onSearch: (value: string) => void }) {
  const [favorites, setFavorites] = useState<number[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  const tabs: Array<{ label: string; value: CategoryKey }> = [{ label: 'Бүгд', value: 'all' }, { label: 'Үхэр', value: 'cow' }, { label: 'Хонь', value: 'sheep' }, { label: 'Адуу', value: 'horse' }, { label: 'Цагаан идээ', value: 'dairy' }];
  const filtered = useMemo(() => products.filter(product => (active === 'all' || product.category === active) && (!onlySaved || favorites.includes(product.id)) && (!search.trim() || `${product.title} ${product.location} ${product.seller}`.toLowerCase().includes(search.trim().toLowerCase()))), [active, favorites, onlySaved, search]);
  useEffect(() => {
    function jumpSaved(ev: Event) { ev.preventDefault(); setOnlySaved(true); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }
    const saved = document.querySelector('.main-nav a[href="#products"]:last-child');
    saved?.addEventListener('click', jumpSaved);
    return () => saved?.removeEventListener('click', jumpSaved);
  }, []);
  return <section className="featured container" id="products" aria-labelledby="featured-heading">
    <div className="section-header featured-header">
      <h2 id="featured-heading">Онцлох бүтээгдэхүүн</h2>
      <button className="view-all" onClick={() => { onCategory('all'); setOnlySaved(false); onSearch(''); }}>Бүгдийг үзэх <Icon name="arrow" size={23}/></button>
    </div>
      <div className="filter-tabs" role="group" aria-label="Бүтээгдэхүүний ангилал">
        {tabs.map(tab => <button key={tab.value} className={active === tab.value ? 'active' : ''} onClick={() => { onCategory(tab.value); setOnlySaved(false); }} aria-pressed={active === tab.value}>{tab.label}</button>)}
      </div>
    {(search || onlySaved) && <div className="active-filter"><span>{onlySaved ? 'Хадгалсан бүтээгдэхүүн' : `“${search}” хайлтын үр дүн`}</span><button onClick={() => { onSearch(''); setOnlySaved(false); onCategory('all'); }}>Цэвэрлэх ×</button></div>}
    <div className="product-grid">
      {filtered.map(product => <ProductCard key={product.id} product={product} liked={favorites.includes(product.id)} onLike={() => setFavorites(prev => prev.includes(product.id) ? prev.filter(id => id !== product.id) : [...prev, product.id])} onDetails={() => onDetails(product)}/>)}
    </div>
    {filtered.length === 0 && <div className="empty-state"><Icon name="search" size={26}/><h3>Бүтээгдэхүүн олдсонгүй</h3><p>Энэ ангилалд одоогоор жишиг бүтээгдэхүүн байхгүй байна.</p><button className="btn btn-primary" onClick={() => { onCategory('all'); setOnlySaved(false); onSearch(''); }}>Бүгдийг харах</button></div>}
    <p className="prototype-note">* Зураг, үнэ, малчны мэдээлэл нь дизайны жишиг өгөгдөл бөгөөд бодит зар биш.</p>
  </section>;
}

function HowItWorks() {
  const steps = [{ number: '1', title: 'Сонгох', desc: 'Хүссэн малаа эсвэл бүтээгдэхүүнээ сонгоно.', icon: 'search' as IconName }, { number: '2', title: 'Захиалах', desc: 'Бүтэн эсвэл тал, хүргэлт эсвэл өөрөө очиж авах сонголтоо хийнэ.', icon: 'cart' as IconName }, { number: '3', title: 'Хүлээн авах', desc: 'Малчнаас шууд, шинэхэн бүтээгдэхүүнээ хүлээн авна.', icon: 'truck' as IconName }];
  return <section className="steps container" id="how-it-works">
    <div className="section-header"><h2>Хялбар 3 алхам</h2><a href="#categories">Дэлгэрэнгүй <Icon name="arrow" size={16}/></a></div>
    <div className="steps-grid">{steps.map((step, index) => <div className="step" key={step.number}>
      <div className="step-circle"><Icon name={step.icon} size={29}/></div>
      <div className="step-content"><h3>{step.number}. {step.title}</h3><p>{step.desc}</p></div>
      {index < 2 && <Icon name="arrow" size={20} className="step-arrow"/>}
    </div>)}</div>
  </section>;
}

function Footer({ onSeller }: { onSeller: () => void }) {
  return <footer className="footer"><div className="container footer-inner"><div><Brand/><p>Монгол нутгийн шим — малчнаас таны гэрт.</p></div><div className="footer-links"><a href="#categories">Бүтээгдэхүүн</a><a href="#products">Өвлийн идэш</a><button onClick={onSeller}>Малчнаар бүртгүүлэх</button></div><small>© 2026 МАЛЧИН · Дизайны прототип</small></div></footer>;
}

function ProductModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const [requested, setRequested] = useState(false);
  useEffect(() => { const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={onClose} role="presentation"><div className="modal product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" onMouseDown={e => e.stopPropagation()}>
    <button className="modal-close icon-button" onClick={onClose} aria-label="Хаах"><Icon name="x"/></button>
    <img className="modal-photo" src={ASSETS + product.image} alt={product.title}/>
    <div className="modal-body"><p className="eyebrow">МАЛЧНААС ШУУД · ДИЗАЙНЫ ЖИШЭЭ</p><h2 id="product-modal-title">{product.title}</h2><strong className="price modal-price">{new Intl.NumberFormat('en-US').format(product.price)} ₮</strong><p>{product.note}</p><div className="modal-specs"><span><Icon name="weight" size={17}/>{product.weight}</span><span><Icon name="pin" size={17}/>{product.location}</span><span><Icon name="user" size={17}/>{product.seller}</span></div>
    {requested ? <p className="demo-feedback"><Icon name="check"/> Прототипын үйлдэл. Бодит захиалга илгээгдээгүй.</p> : <button className="btn btn-primary" onClick={() => setRequested(true)}>Захиалгын жишээ <Icon name="arrow" size={17}/></button>}
    </div>
  </div></div>;
}

function SellerModal({ onClose }: { onClose: () => void }) {
  const [done, setDone] = useState(false);
  return <div className="modal-backdrop" onMouseDown={onClose} role="presentation"><div className="modal seller-modal" role="dialog" aria-modal="true" aria-labelledby="seller-modal-title" onMouseDown={e => e.stopPropagation()}>
    <button className="modal-close icon-button" onClick={onClose} aria-label="Хаах"><Icon name="x"/></button>
    <div className="modal-body"><p className="eyebrow">МАЛЧИН БОЛОХ</p><h2 id="seller-modal-title">Малчнаар бүртгүүлэх</h2><p>Өөрийн малыг хэрэглэгчдэд шууд санал болгох хэсгийн дизайн.</p>
    {!done ? <form className="seller-form" onSubmit={e => { e.preventDefault(); setDone(true); }}><label>Таны нэр<input type="text" placeholder="Нэрээ оруулна уу" minLength={2} required/></label><label>Утасны дугаар<input type="tel" placeholder="99xxxxxx" pattern="[0-9]{8}" title="8 оронтой дугаар" required/></label><label>Аймаг, сум<input type="text" placeholder="Жишээ: Архангай, Цэнхэр" required/></label><button className="btn btn-primary" type="submit">Үргэлжлүүлэх <Icon name="arrow" size={18}/></button></form> : <p className="demo-feedback"><Icon name="check" size={22}/> Энэ нь зөвхөн прототип. Мэдээллийг серверт хадгалаагүй.</p>}
    </div>
  </div></div>;
}

function SearchModal({ onClose, value, onChange }: { onClose: () => void; value: string; onChange: (value: string) => void }) {
  return <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Бүтээгдэхүүн хайх"><div className="container search-inner"><Icon name="search" size={23}/><input autoFocus placeholder="Үхэр, хонь, ааруул хайх…" value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => e.key === 'Enter' && (onClose(), document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }))}/><button className="icon-button" onClick={onClose} aria-label="Хайлтын цонхыг хаах"><Icon name="x"/></button></div><p className="container search-hint">Enter дарж үр дүнг харах</p></div>;
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryKey>('all');
  const [productModal, setProductModal] = useState<Product | null>(null);
  const [sellerOpen, setSellerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  useEffect(() => { document.body.style.overflow = (productModal || sellerOpen || searchOpen) ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [productModal, sellerOpen, searchOpen]);
  return <>
    <main><div className="homepage-intro"><Header onSeller={() => setSellerOpen(true)} onSearch={() => setSearchOpen(true)}/><Hero onSeller={() => setSellerOpen(true)}/><CategoryStrip active={activeCategory} onPick={setActiveCategory}/></div><div className="marketplace-content"><DuoPromo onCategory={setActiveCategory}/><Featured active={activeCategory} onCategory={setActiveCategory} onDetails={setProductModal} search={search} onSearch={setSearch}/></div><HowItWorks/></main>
    <Footer onSeller={() => setSellerOpen(true)}/>
    {productModal && <ProductModal product={productModal} onClose={() => setProductModal(null)}/>}
    {sellerOpen && <SellerModal onClose={() => setSellerOpen(false)}/>}
    {searchOpen && <SearchModal value={search} onChange={setSearch} onClose={() => setSearchOpen(false)}/>}
  </>;
}
