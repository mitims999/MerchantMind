'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BarChart3, BookOpen, Check, CheckCheck, ChevronDown, CircleHelp,
  Leaf, Menu, Package, Plus, ReceiptText, RotateCcw, ShieldCheck, Sparkles,
  Sprout, Store, Sun, Users, X,
} from 'lucide-react';
import { setApiMode } from '@/lib/api/client';
import styles from './LandingPage.module.css';

const currency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const barAmounts = [650, 1100, 900, 1500, 1000, 1850, 1500];
const questions = [
  ['Is the sample shop connected to my records?', 'No. The sample shop is a separate space with illustrative records. Sign in to your own shop to save your products, sales and customers.'],
  ['Does MerchantMind process payments?', 'MerchantMind records payments you receive outside the app. It does not collect or transfer money. Campaign rewards and the payment simulator are simulations.'],
  ['Can I keep track of customer credit?', 'Yes. Save a credit sale against a customer, record each repayment, and see the remaining balance in your credit ledger.'],
  ['Will I get a forecast straight away?', 'You can see your recorded collections right away. Forecasts need at least 28 complete past days and enough observations for each predicted weekday. Missing history stays unknown.'],
];

function Brand({ light = false }: { light?: boolean }) {
  return <span className={`${styles.brand} ${light ? styles.brandLight : ''}`}><span className={styles.brandMark}><Sprout size={25} strokeWidth={1.7} aria-hidden="true" /></span><span>Merchant<span className={styles.brandMind}>Mind</span><span className={styles.brandDot}>.</span></span></span>;
}

function ShopPreview() {
  const [view, setView] = useState<'sales' | 'credit' | 'customers'>('sales');
  const [sales, setSales] = useState(0);
  const [repayments, setRepayments] = useState(0);
  const [groups, setGroups] = useState(false);
  const [notice, setNotice] = useState('');
  const scene = useRef<HTMLDivElement>(null);
  const reset = () => { setSales(0); setRepayments(0); setGroups(false); setNotice('Preview reset. Have another look around.'); };
  const amounts = barAmounts.map((value, index) => index === 6 ? value + sales * 120 : value);
  const chartScale = Math.ceil(Math.max(...amounts) / 1000) * 1000;
  const values = amounts.map(value => value / chartScale * 100);
  const total = view === 'credit' ? Math.max(0, 1200 - repayments * 50) : 8500 + sales * 120;
  return <div className={styles.previewScene} ref={scene} onPointerMove={event => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    scene.current?.style.setProperty('--tilt-x', `${((event.clientY - bounds.top) / bounds.height - .5) * -3}deg`);
    scene.current?.style.setProperty('--tilt-y', `${((event.clientX - bounds.left) / bounds.width - .5) * 3}deg`);
  }} onPointerLeave={() => { scene.current?.style.setProperty('--tilt-x', '0deg'); scene.current?.style.setProperty('--tilt-y', '0deg'); }}>
    <div className={styles.orbitOne} aria-hidden="true" /><div className={styles.orbitTwo} aria-hidden="true" />
    <span className={`${styles.orbitIcon} ${styles.orbitLeaf}`} aria-hidden="true"><Leaf size={22} /></span>
    <div className={styles.previewFrame}>
      <div className={styles.previewTop}><span className={styles.windowDots} aria-hidden="true"><i /><i /><i /></span><span>YOUR EVERYDAY WORKSPACE</span><Store size={15} aria-hidden="true" /></div>
      <div className={styles.previewBody}>
        <div className={styles.previewGreeting}><span className={styles.miniStore}><Store size={19} /></span><div><strong>The little corner shop</strong><span>Let&apos;s make today a good one.</span></div><span className={styles.exampleLabel}>SAMPLE</span></div>
        <div className={styles.previewTabs} role="group" aria-label="Shop preview sections">{[
          ['sales', 'Sales', ReceiptText], ['credit', 'Credit', BookOpen], ['customers', 'Customers', Users],
        ].map(([key, label, Icon]) => {
          const TabIcon = Icon as typeof ReceiptText;
          return <button type="button" key={key as string} aria-pressed={view === key} onClick={() => { setView(key as typeof view); setNotice(''); }}><TabIcon size={15} aria-hidden="true" />{label as string}</button>;
        })}</div>
        <div className={styles.previewMetric}>
          <div><span>{view === 'credit' ? 'Customer credit outstanding' : view === 'customers' ? 'Know the people behind the purchases' : 'Your recorded collections'}</span><strong aria-live="polite">{view === 'customers' ? groups ? '5 regulars. 2 new faces.' : 'Every customer has a story.' : currency(total)}</strong></div>
          <span className={styles.metricIcon}>{view === 'credit' ? <BookOpen size={24} /> : view === 'customers' ? <Users size={24} /> : <BarChart3 size={24} />}</span>
        </div>
        {view === 'sales' ? <div className={styles.previewChart} aria-label="Illustrative weekly collections"><div className={styles.chartGrid} aria-hidden="true"><span>{chartScale / 1000}k</span><span>{chartScale / 2000}k</span><span>0</span></div><div className={styles.bars}>{values.map((height, index) => <div key={index}><span style={{ height: `${height}%` }} className={index === 5 ? styles.goldBar : ''}><i>{currency(amounts[index])}</i></span><small>{days[index]}</small></div>)}</div></div>
          : view === 'credit' ? <div className={styles.previewCustomers}><div><span className={styles.avatar}>A</span><div><strong>Asha</strong><span>Repayments, kept together</span></div><strong>{currency(Math.max(0, 1200 - repayments * 50))}</strong></div><div className={styles.creditProgress}><i style={{ width: `${Math.min(100, repayments * 50 / 1200 * 100)}%` }} /></div><p>A clear balance. One less thing to remember.</p></div>
          : <div className={styles.previewCustomers}>{(groups ? [['A', 'Asha', 'Regular customer'], ['R', 'Ravi', 'New customer']] : [['A', 'Asha', '3 recorded visits'], ['R', 'Ravi', 'First purchase recorded']]).map(([initial, name, detail]) => <div key={name}><span className={styles.avatar}>{initial}</span><div><strong>{name}</strong><span>{detail}</span></div><CheckCheck size={17} aria-hidden="true" /></div>)}</div>}
        <div className={styles.previewActionRow}><button type="button" className={styles.previewAction} disabled={view === 'credit' && total === 0} onClick={() => {
          if (view === 'sales') { setSales(value => value + 1); setNotice('Sample sale added: ₹120. Your real shop is unchanged.'); }
          else if (view === 'credit') { setRepayments(value => value + 1); setNotice('Sample repayment recorded: ₹50. Your real shop is unchanged.'); }
          else { setGroups(value => !value); setNotice('Illustrative customer groups. Your real shop is unchanged.'); }
        }}>{view === 'customers' ? <Users size={15} /> : <Plus size={15} />}{view === 'sales' ? 'Add a sample sale' : view === 'credit' ? 'Record a sample repayment' : groups ? 'Show purchase history' : 'Show customer groups'}</button><button type="button" onClick={reset} className={styles.resetPreview} aria-label="Reset interactive preview"><RotateCcw size={16} /></button></div>
        <p role="status" className={styles.previewNotice}>{notice || 'Interactive preview · Sample figures only'}</p>
      </div>
    </div>
    <div className={styles.floatingNote}><span><Check size={19} /></span><div><strong>A little more organised.</strong><small>A lot more peace of mind.</small></div><Sparkles size={18} className={styles.goldIcon} /></div>
    <span className={styles.previewCaption}>A little preview. Go on, try the buttons.</span>
  </div>;
}

export default function LandingPage() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paid, setPaid] = useState(50);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [lowStock, setLowStock] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sample = () => { setApiMode('mock'); router.push('/dashboard'); };
  const allowSamples = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  return <div className={styles.landing}>
    <a href="#landing-main" className={styles.skipLink}>Skip to content</a>
    <header className={styles.header} onKeyDown={event => { if (event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); } }}>
      <div className={styles.navInner}><Link href="/" aria-label="MerchantMind home"><Brand /></Link><nav className={styles.desktopNav} aria-label="Main navigation"><a href="#product">The workspace</a><a href="#how-it-works">How it works</a><a href="#questions">Good to know</a></nav><div className={styles.navActions}><Link href="/account" className={styles.signIn}>Sign in</Link><Link href="/account#flow=register" className={styles.navCta}>Open my shop</Link><button ref={menuButton} type="button" className={styles.menuToggle} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(value => !value)}>{menuOpen ? <X size={23} /> : <Menu size={23} />}</button></div></div>
      {menuOpen && <nav id="landing-menu" className={styles.mobileNav} aria-label="Mobile navigation">{[['#product','The workspace'],['#how-it-works','How it works'],['#questions','Good to know']].map(([href, label]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>}
    </header>
    <main id="landing-main">
      <section className={styles.hero} aria-labelledby="hero-title"><div className={styles.heroGlow} aria-hidden="true" /><div className={styles.heroInner}>
        <div className={styles.heroCopy}><div className={styles.eyebrow}><Sun size={17} aria-hidden="true" /><span>A BRIGHTER DAY FOR YOUR BUSINESS</span></div><h1 id="hero-title">Your shop,<br />in a whole<br /><em>new light.</em><span className={styles.heroSpark} aria-hidden="true">✳</span></h1><p>Less to keep in your head.<br className={styles.desktopBreak} /> More room to grow your business.</p><p className={styles.heroDescription}>Bring sales, stock, customer credit and insights into one thoughtful workspace. Built for your everyday.</p><div className={styles.heroActions}><Link href="/account#flow=register" className={styles.goldButton}>Let&apos;s set up your shop <Sprout size={19} aria-hidden="true" /></Link>{allowSamples && <button type="button" onClick={sample} className={styles.textButton}>Explore the sample shop <span className={styles.playIcon} aria-hidden="true">▶</span></button>}</div><div className={styles.heroReassurance}><ShieldCheck size={16} /><span>Your records. Your shop. A clearer view.</span></div></div>
        <ShopPreview />
      </div><div className={styles.heroBottom}><span>SMALL SHOP. BIG POSSIBILITIES.</span><span className={styles.scrollCue}>Make yourself at home <ChevronDown size={15} /></span></div></section>
      <section className={styles.capabilityStrip} aria-label="Workspace capabilities">{[[ReceiptText,'Every sale, recorded'],[Package,'Stock, in sight'],[BookOpen,'Credit, kept clear'],[BarChart3,'Patterns, made useful']].map(([Icon, text]) => { const ItemIcon = Icon as typeof Package; return <div key={text as string}><ItemIcon size={20} strokeWidth={1.5} aria-hidden="true" /><span>{text as string}</span></div>; })}</section>
      <section id="product" className={styles.productSection} aria-labelledby="product-title"><div className={styles.sectionIntro}><div><p className={styles.sectionEyebrow}><Leaf size={16} /> A LITTLE LESS CHAOS</p><h2 id="product-title">Everything connects.<br /><em>It just feels simpler.</em></h2></div><p>The sale, the stock, the familiar face at the counter. Keep the details together, so you can focus on the bigger picture.</p></div>
        <div className={styles.featureGrid}>
          <article className={`${styles.featureCard} ${styles.stockCard}`}><div className={styles.featureHeading}><span><Package size={21} /></span><small>SALES & INVENTORY</small></div><h3>Know what&apos;s moving.<br />And what&apos;s running low.</h3><p>Record a sale and keep stock in step. Prices and purchase costs stay together, too.</p><div className={styles.stockPreview}><div><strong>On your shelves</strong><button type="button" aria-pressed={lowStock} onClick={() => setLowStock(value => !value)}>{lowStock ? 'Show all' : 'Low stock'}</button></div>{[['Basmati rice','48','R'],['Masala chai','6','C'],['Cooking oil','24','O']].filter(([,units])=>!lowStock||Number(units)<10).map(([name,units,initial])=><div className={styles.stockRow} key={name}><span className={styles.productIcon}>{initial}</span><span><strong>{name}</strong><small>{Number(units)<10?'Time for a restock':'Ready for your next sale'}</small></span><span className={Number(units)<10?styles.lowStock:styles.stockUnits}>{units}<small>units</small></span></div>)}<span className={styles.illustrationLabel}>Illustrative inventory</span></div></article>
          <article className={`${styles.featureCard} ${styles.creditCard}`}><div className={styles.featureHeading}><span><BookOpen size={21} /></span><small>CUSTOMER CREDIT</small></div><h3>Keep trust personal.<br />Keep the balance clear.</h3><p>A credit sale, a part payment, a settled balance. Follow the whole story in one ledger.</p><div className={styles.repaymentDemo}><div className={styles.repaymentLabel}><span>Example credit sale</span><strong>₹120</strong></div><div className={styles.balanceDisplay}><span>Still to collect</span><strong aria-live="polite">{currency(120-paid)}</strong></div><label htmlFor="preview-repayment">Try a repayment <strong>{currency(paid)}</strong></label><input id="preview-repayment" type="range" min={0} max={120} step={10} value={paid} onChange={event=>setPaid(Number(event.target.value))} /><div className={styles.sliderEnds}><span>₹0 paid</span><span>₹120 paid</span></div><span className={styles.illustrationLabel}>Try the slider · No real records change</span></div></article>
          <article className={`${styles.featureCard} ${styles.reportCard}`}><div className={styles.featureHeading}><span><Sparkles size={21} /></span><small>INSIGHTS & SUMMARIES</small></div><h3>A clearer picture.<br />In your own language.</h3><p>See recorded collections, understand customer patterns, and read your daily summary in English or Hindi.</p><div className={styles.summaryPreview}><div><span className={styles.summarySun}><Sun size={22} /></span><strong>Your day, at a glance</strong></div><div className={styles.languageToggle} role="group" aria-label="Example summary language"><button type="button" aria-pressed={language==='en'} onClick={()=>setLanguage('en')}>English</button><button type="button" aria-pressed={language==='hi'} onClick={()=>setLanguage('hi')}>हिन्दी</button></div><p lang={language==='hi'?'hi':'en'} aria-live="polite">{language==='en'?'₹240 collected. 3 payments recorded. Your customer’s credit balance is cleared.':'₹240 की वसूली हुई। 3 भुगतान दर्ज हुए। ग्राहक का बकाया शून्य है।'}</p><span className={styles.illustrationLabel}>An example summary, not your shop data</span></div></article>
        </div>
      </section>
      <section id="how-it-works" className={styles.workflowSection} aria-labelledby="workflow-title"><div className={styles.workflowOrbits} aria-hidden="true"><i /><i /><i /></div><div className={styles.workflowInner}><div className={styles.workflowIntro}><p className={styles.darkEyebrow}><Sun size={16} /> GOOD THINGS START SMALL</p><h2 id="workflow-title">A simple start.<br /><em>A stronger routine.</em></h2><Link href="/account#flow=register" className={styles.goldButton}>Make it your workspace <Sprout size={18} /></Link></div><div className={styles.workflowSteps}>{[[Store,'Make yourself at home','Create your shop account and verify your email. Your workspace starts with your own records.'],[ReceiptText,'Keep the day together','Add products, record sales, and keep customer credit and repayments up to date.'],[Sprout,'Find your next small step','Review your collections and customer patterns. Forecasts appear when there is enough complete history.']].map(([Icon,title,text])=>{const StepIcon=Icon as typeof Store;return <div key={title as string}><span className={styles.stepIcon}><StepIcon size={23} strokeWidth={1.5} /></span><div><h3>{title as string}</h3><p>{text as string}</p></div></div>;})}</div></div></section>
      <section id="questions" className={styles.faqSection} aria-labelledby="faq-title"><div><p className={styles.sectionEyebrow}><CircleHelp size={17} /> BEFORE YOU COME IN</p><h2 id="faq-title">A few things<br /><em>worth knowing.</em></h2><p>No mystery. Just a little more clarity.</p></div><div className={styles.faqList}>{questions.map(([question,answer])=><details key={question}><summary>{question}<Plus size={21} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div></section>
      <section className={styles.finalSection} aria-labelledby="final-title"><div className={styles.finalSun} aria-hidden="true"><Sun size={210} strokeWidth={.6} /></div><p className={styles.sectionEyebrow}>HERE&apos;S TO WHAT&apos;S NEXT</p><h2 id="final-title">Make room for<br /><em>a better shop day.</em></h2><Link href="/account#flow=register" className={styles.forestButton}>Create my shop <Sprout size={19} /></Link><p>Already part of the neighbourhood? <Link href="/account">Sign in to your shop</Link></p></section>
    </main>
    <footer className={styles.footer}><div><Link href="/" aria-label="MerchantMind home"><Brand /></Link><p>Made for the everyday.<br />And everything you&apos;re building.</p></div><div><a href="#product">The workspace</a><Link href="/account">Sign in</Link>{allowSamples&&<button type="button" onClick={sample}>Explore sample data</button>}</div><div className={styles.footerNote}><span>Thoughtful tools. Clearer records.</span><span>Amounts in INR · Asia/Kolkata</span><small>Records payments; does not process money.</small></div></footer>
  </div>;
}
