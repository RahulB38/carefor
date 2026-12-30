// Builds every page of the website from store.json, medicines.csv and hindi-names.json.
// Run:  node build.js     Output goes to ../website
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/^\uFEFF/, '');
const S = JSON.parse(read('store.json')), HN = JSON.parse(read('hindi-names.json'));
const OUT = path.join(__dirname, '..', 'website');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const t = (en, hi) => `<span class="en" lang="en">${en}</span><span class="hi" lang="hi">${hi}</span>`;
const b = o => t(esc(o.en), esc(o.hi));

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(x => x.trim()));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}

// key, Hindi name, words people type, pack colour
const CATS = {
  'Fever & Pain': ['fever', 'बुखार और दर्द', 'bukhar fever dard pain sar sir headache sirdard badan kamar jod बुखार दर्द सिर सर बदन कमर जोड़', '#d9480f'],
  'Cold & Allergy': ['cold', 'सर्दी और एलर्जी', 'sardi jukam khansi cold cough allergy सर्दी ज़ुकाम खांसी एलर्जी', '#0b7285'],
  'Stomach & Digestion': ['stomach', 'पेट और पाचन', 'pet gas acidity stomach dard पेट गैस एसिडिटी दर्द', '#2b8a3e'],
  'Diabetes': ['diabetes', 'शुगर', 'sugar diabetes शुगर मधुमेह डायबिटीज़', '#1864ab'],
  'Heart & BP': ['heart', 'दिल और बीपी', 'bp heart dil blood pressure बीपी दिल', '#a61e4d'],
  'Antibiotics': ['antibiotics', 'एंटीबायोटिक', 'antibiotic infection एंटीबायोटिक', '#5f3dc4'],
  'Vitamins': ['vitamins', 'विटामिन', 'vitamin takat kamzori विटामिन ताकत कमज़ोरी', '#e67700'],
  'Skin Care': ['skin', 'त्वचा', 'skin twacha cream त्वचा', '#c2255c'],
  'First Aid': ['firstaid', 'फर्स्ट एड', 'first aid chot patti चोट पट्टी', '#c92a2a'],
  'Health Devices': ['devices', 'मशीनें', 'machine device मशीन', '#364fc7'],
  'Baby & Mother': ['baby', 'माँ और बच्चा', 'baby bachha maa बच्चा माँ', '#1098ad'],
  'Personal Care': ['personal', 'रोज़ की देखभाल', 'personal care hygiene', '#087f5b'],
};
const catEntries = Object.entries(CATS);

const seen = new Set();
const MEDS = parseCSV(read('medicines.csv')).map((m, i) => {
  const line = `medicines.csv row ${i + 2} (${m.name || 'no name'})`;
  if (!m.id || seen.has(m.id)) throw Error(`${line}: id is missing or repeated`);
  seen.add(m.id);
  if (!CATS[m.category]) throw Error(`${line}: unknown category "${m.category}"`);
  const qty = Number(m.quantity), mrp = Number(m.mrp);
  if (!(mrp > 0)) throw Error(`${line}: MRP must be more than 0`);
  if (m.quantity === '' || !(qty >= 0)) throw Error(`${line}: quantity must be 0 or more`);
  return { ...m, hi: HN[m.id] || m.name, qty, mrp, rx: /^y/i.test(m.prescription), cat: CATS[m.category][0], colour: CATS[m.category][3],
    status: qty <= 0 ? 'out' : qty < 10 ? 'low' : 'in' };
});
const STATUS = { in: t('In stock', 'मौजूद है'), low: t('Few left', 'थोड़ी बची है'), out: t('Out of stock', 'अभी नहीं है') };
const price = n => '₹' + n.toLocaleString('en-IN');

const ic = {
  search: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  chat: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.5 5.3 16A8.5 8.5 0 1 1 8.500 19.200Z"/></svg>',
  phone: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.500h3.500l1.700 4.600-2.200 1.600a12 12 0 0 0 6.300 6.300l1.600-2.200 4.600 1.700V19a1.800 1.800 0 0 1-2 1.800A16.500 16.500 0 0 1 3.200 5.500 1.800 1.800 0 0 1 5 3.500Z"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-2.300-1.600L14.300 21 12 19.400 9.700 21l-2.400-1.600L5 21ZM9 8h6M9 12h6"/></svg>',
  menu: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
  close: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>',
};
const mark = (l, r, c) => `<svg class="mark" viewBox="0 0 64 60" aria-hidden="true"><path d="M31 55C17 45 5 34 5 20 5 10 12 4 20 4c5 0 9 2.500 12 7" fill="none" stroke="${l}" stroke-width="6" stroke-linecap="round"/><path d="M32 11c3-4.500 7-7 12-7 8 0 15 6 15 16 0 14-12 25-26 35" fill="none" stroke="${r}" stroke-width="6" stroke-linecap="round"/><path d="M28 17h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" fill="${c}"/></svg>`;
const logo = dark => `<a class="logo" href="index.html" aria-label="${esc(S.fullName)}">${dark ? mark('#76d72c', '#fff', '#fff') : mark('#4fae1c', '#0b3f34', '#0b3f34')}<span class="logo-t"><b>Care<i>For</i></b><small>Medical Store</small></span></a>`;

const NAV = [['medicines', 'Medicines', 'दवाइयाँ'], ['license-details', 'Licence', 'लाइसेंस'], ['registered-pharmacist', 'Pharmacist', 'फार्मासिस्ट'], ['about', 'About', 'दुकान के बारे में'], ['contact', 'Contact', 'संपर्क']];
const waBtn = (cls = '', en = 'Ask on WhatsApp', hi = 'WhatsApp पर पूछें') => `<a class="btn ${cls}" data-wa href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">${ic.chat}${t(en, hi)}</a>`;
const callBtn = (cls = '') => `<a class="btn ${cls}" data-call href="${S.phone ? 'tel:' + S.phone : 'contact.html'}">${ic.phone}${t('Call the shop', 'दुकान पर फ़ोन करें')}</a>`;
const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(S.address.en);
const hr = h => (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM');
const hoursEn = `${hr(S.opens)} to ${hr(S.closes)}`, hoursHi = `सुबह ${S.opens % 12 || 12} से रात ${S.closes % 12 || 12} बजे`;
const sample = S.demo ? `<p class="sample">${t('Sample details, shown for demonstration only.', 'ये नमूने की जानकारी है, सिर्फ़ दिखाने के लिए।')}</p>` : '';

const searchBox = () => `<div class="finder" data-finder>
<form action="medicines.html" role="search"><label class="vh" for="q">${t('Search medicines', 'दवा खोजें')}</label>${ic.search}
<input id="q" name="q" type="search" autocomplete="off" data-ph-en="Medicine name or problem" data-ph-hi="दवा का नाम या तकलीफ़ लिखें" placeholder="Medicine name or problem" role="combobox" aria-expanded="false" aria-controls="q-list" aria-autocomplete="list">
<button class="btn lime" type="submit">${t('Search', 'खोजें')}</button></form>
<div id="q-list" class="finder-list" role="listbox" aria-label="Medicines" hidden></div></div>`;

function page(file, titleEn, titleHi, desc, body, cls = '') {
  const url = S.siteUrl ? S.siteUrl.replace(/\/$/, '') + '/' + (file === 'index' ? '' : file + '.html') : '';
  const ld = S.demo ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Pharmacy', name: S.fullName, address: S.address.en, telephone: S.phone, url: S.siteUrl, openingHours: `Mo-Su ${String(S.opens).padStart(2, 0)}:00-${String(S.closes).padStart(2, 0)}:00` }).replace(/</g, '\\u003c')}</script>`;
  const html = `<!doctype html>
<html lang="en" data-lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titleEn)}</title>
<meta name="description" content="${esc(desc)}">
${S.demo ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#0b3f34">
<meta property="og:title" content="${esc(titleEn)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website">
${url ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:image" content="${S.siteUrl.replace(/\/$/, '')}/img/share.jpg">` : ''}
<link rel="icon" href="img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="style.css">
<script>(function(d){try{var q=/[?&]lang=(hi|en)/.exec(location.search),l=q?q[1]:localStorage.getItem('cf-lang');if(l==='hi'){d.lang='hi';d.dataset.lang='hi'}}catch(e){}})(document.documentElement)</script>
${ld}
</head>
<body class="${cls}" data-title-en="${esc(titleEn)}" data-title-hi="${esc(titleHi)}">
<a class="skip" href="#main">${t('Skip to content', 'सीधे जानकारी पर जाएँ')}</a>
<header class="top"><div class="wrap top-in">${logo(false)}
<nav id="nav" class="nav" aria-label="Main">${NAV.map(n => `<a href="${n[0]}.html"${n[0] === file ? ' aria-current="page"' : ''}>${t(n[1], n[2])}</a>`).join('')}</nav>
<div class="top-act"><button class="lang" type="button" data-lang-btn><span class="en" lang="hi">हिंदी</span><span class="hi" lang="en">English</span></button>
<button class="btn green list-btn" type="button" data-open-list>${ic.list}${t('My list', 'मेरी पर्ची')}<span class="count" data-count hidden>0</span></button>
<button class="menu" type="button" aria-expanded="false" aria-controls="nav" aria-label="Menu">${ic.menu}${ic.close}</button></div></div></header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap foot-in">
<div class="foot-a">${logo(true)}<p>${b(S.address)}</p><p>${t('Open daily, ' + hoursEn, 'रोज़ खुला, ' + hoursHi)}</p></div>
<nav aria-label="Footer">${NAV.map(n => `<a href="${n[0]}.html">${t(n[1], n[2])}</a>`).join('')}<a href="privacy.html">${t('Privacy and terms', 'गोपनीयता और शर्तें')}</a></nav>
<div class="foot-c"><p>${t('Drug licence', 'ड्रग लाइसेंस')}<br><b>${S.licence.number.split(', ').join('<br>')}</b></p><p>GSTIN<br><b>${S.gstin}</b></p></div>
</div><div class="wrap foot-end"><p>${t('Prescription medicines are given only against a valid prescription.', 'पर्चे वाली दवा सही पर्चा दिखाने पर ही मिलती है।')}</p>
${S.demo ? `<p>${t('This is a demo website. The licence, pharmacist, phone, stock and prices are samples.', 'यह एक डेमो वेबसाइट है। लाइसेंस, फार्मासिस्ट, फ़ोन, स्टॉक और दाम नमूने के हैं।')}</p>` : ''}</div></footer>
<div class="dock"><a data-call href="${S.phone ? 'tel:' + S.phone : 'contact.html'}">${ic.phone}${t('Call', 'फ़ोन')}</a><a data-wa href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">${ic.chat}<span>WhatsApp</span></a><button type="button" data-open-list>${ic.list}${t('My list', 'मेरी पर्ची')}<span class="count" data-count hidden>0</span></button></div>
<dialog class="slip" id="slip" aria-labelledby="slip-h"><div class="slip-in"><div class="slip-top"><h2 id="slip-h">${t('My list', 'मेरी पर्ची')}</h2><button type="button" data-close-list aria-label="Close">${ic.close}</button></div><div data-slip-body></div></div></dialog>
<div class="toast" role="status" aria-live="polite"></div>
<script src="data.js"></script><script src="app.js"></script>
</body></html>`;
  fs.writeFileSync(path.join(OUT, file + '.html'), html.replace(/\n{2,}/g, '\n'));
}

const picture = (n, w, h, altEn, extra = 'loading="lazy"') => `<img src="img/${n}.webp" width="${w}" height="${h}" alt="${altEn}" ${extra}>`;

// ---- shelf -------------------------------------------------------------
const shape = m => ({ Tablet: 'box', Capsule: 'box', Syrup: 'bottle', Liquid: 'bottle', Lotion: 'bottle', Drops: 'drops', Gel: 'tube', Cream: 'tube', Ointment: 'tube', Sachet: 'tall', Powder: 'tall', Surgical: 'tall', Device: 'big', 'Baby care': 'big', 'Personal care': 'big' }[m.form] || 'box');
const INKS = ['#1864ab', '#e67700', '#0b7285', '#6741d9', '#2b8a3e', '#a61e6d', '#364fc7', '#087f5b'];
const pack = (m, i, all, off = catEntries.findIndex(c => c[1][0] === m.cat)) => `<li class="slot"><button type="button" class="pack ${shape(m)} v${(i + off) % 4} ${m.status}${m.rx ? ' rx' : ''}" style="--c:${INKS[(i * 3 + off) % 8]}" data-add="${m.id}" aria-pressed="false"><span class="face"><b>${t(esc(m.name), esc(m.hi))}</b><small>${esc(m.pack)}</small></span></button>
<div class="tag"><b>${price(m.mrp)}</b><span class="st ${m.status}">${STATUS[m.status]}</span></div></li>`;
const shelfCats = catEntries.slice(0, 7);
const shelf = `<div class="shelf" data-shelf><div class="tabs" role="tablist" aria-label="Shelves">${shelfCats.map(([n, c], i) => `<button type="button" role="tab" id="tab-${c[0]}" aria-controls="sh-${c[0]}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${t(esc(n), c[1])}</button>`).join('')}</div>
${shelfCats.map(([n, c], i) => `<div role="tabpanel" id="sh-${c[0]}" aria-labelledby="tab-${c[0]}" class="row"${i ? ' hidden' : ''}><ul>${MEDS.filter(m => m.cat === c[0]).slice(0, 8).map((m, i, all) => pack(m, i, all)).join('')}</ul></div>`).join('')}</div>`;

const strip = `<svg class="strip" viewBox="0 0 560 250" role="img" aria-label="Back of a tablet strip with a red line down its left side"><defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef1f0"/><stop offset=".45" stop-color="#cfd6d4"/><stop offset=".55" stop-color="#e9edec"/><stop offset="1" stop-color="#c3cbc9"/></linearGradient></defs>
<rect x="1" y="1" width="558" height="248" rx="12" fill="url(#foil)"/>${[0, 1].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${86 + c * 92}" y="${28 + r * 146}" width="74" height="48" rx="24" fill="#dfe5e3" stroke="#aeb9b6" stroke-width="1.500"/>`).join('')).join('')}
<rect x="34" y="1" width="11" height="248" fill="#d3202a"/><text x="86" y="114" class="s1">Schedule H prescription drug</text><text x="86" y="137" class="s2">Not to be sold by retail without the prescription</text><text x="86" y="156" class="s2">of a registered medical practitioner</text></svg>`;

const faqs = [
  ['Do I need a prescription?', 'क्या डॉक्टर का पर्चा चाहिए?', 'For medicines marked with a red line, yes. Bring the prescription to the shop or keep a photo ready to show us.', 'जिन दवाओं पर लाल लकीर है, उनके लिए हाँ। पर्चा दुकान पर लाइए या उसकी फ़ोटो तैयार रखिए।'],
  ['Is the stock on this website live?', 'क्या वेबसाइट का स्टॉक लाइव है?', `The shop updates it. It was last updated on ${S.stockUpdated.en}. Call or send your list before you travel, and we will confirm.`, `स्टॉक दुकान से अपडेट होता है। आख़िरी अपडेट ${S.stockUpdated.hi} को हुआ। दूर से आ रहे हैं तो पहले फ़ोन करें या पर्ची भेजें।`],
  ['My medicine is not listed. What should I do?', 'मेरी दवा सूची में नहीं है, क्या करूँ?', 'Send us its name or a photo of the strip on WhatsApp. We will tell you if we can get it.', 'दवा का नाम या पत्ते की फ़ोटो WhatsApp पर भेजिए। मँगवा सकते हैं या नहीं, हम बता देंगे।'],
  ['Do you deliver at home?', 'क्या दवा घर पहुँचाते हैं?', 'Yes, in Jewar. Send your list and address on WhatsApp and we will tell you the delivery time.', 'हाँ, जेवर में। WhatsApp पर पर्ची और पता भेजिए, हम समय बता देंगे।'],
];
const faqHtml = `<div class="faqs">${faqs.map(f => `<details><summary>${t(f[0], f[1])}</summary><p>${t(f[2], f[3])}</p></details>`).join('')}</div>`;

const facts = rows => `<dl class="facts">${rows.map(r => `<div><dt>${t(r[0], r[1])}</dt><dd>${r[2]}</dd></div>`).join('')}</dl>`;

// ---- pages -------------------------------------------------------------
page('index', 'CareFor Medical Store, Jewar', 'CareFor मेडिकल स्टोर, जेवर', 'Check medicine stock at CareFor Medical Store, Main Market, Jewar. Search in Hindi or English and send your list on WhatsApp.', `
<section class="hero"><div class="hero-t"><h1 lang="hi">दवा है या नहीं,<br>घर से देख लीजिए।</h1>
<p>${t('Search the shelves at CareFor in Jewar before you step out. Make a list, send it on WhatsApp, and we will keep it ready.', 'निकलने से पहले देखिए कि जेवर के CareFor में आपकी दवा है या नहीं। पर्ची बनाइए, WhatsApp पर भेजिए, हम दवा तैयार रखेंगे।')}</p>
${searchBox()}
<div class="tries"><span>${t('Try', 'जैसे')}</span>${['बुखार', 'sugar', 'BP', 'gas', 'Dolo'].map(x => `<button type="button" data-try="${x}">${x}</button>`).join('')}</div></div>
<div class="hero-p"><img src="img/shopfront-1448.webp" srcset="img/shopfront-800.webp 800w, img/shopfront-1448.webp 1448w" sizes="(max-width:900px) 100vw, 50vw" width="1448" height="1086" alt="The front of CareFor Medical Store, with its green signboard and glass doors" fetchpriority="high"></div></section>
<div class="fascia"><ul class="wrap"><li data-open-now>${t('Open daily, ' + hoursEn, 'रोज़ खुला, ' + hoursHi)}</li><li>${b(S.addressShort)}</li><li>${t('Home delivery in Jewar', 'जेवर में होम डिलीवरी')}</li><li class="since">${t('Since ' + S.since, S.since + ' से')}</li></ul></div>

<section class="sec wrap"><div class="head"><h2>${t('Look along the shelves', 'अलमारी में देखिए')}</h2><p>${t('Tap a pack to put it on your list. Stacked packs mean plenty in stock, a single pack means only a few are left, and an outline means it has run out.', 'पर्ची में जोड़ने के लिए डिब्बे पर दबाएँ। एक के ऊपर एक डिब्बे यानी काफ़ी स्टॉक, एक डिब्बा यानी थोड़ी बची है, और खाली खाका यानी अभी नहीं है।')}</p></div>
${shelf}<p class="after"><a class="link" href="medicines.html">${t(`See all ${MEDS.length} medicines`, `सभी ${MEDS.length} दवाइयाँ देखें`)}</a></p></section>

<section class="red"><div class="wrap red-in"><div><h2 lang="hi">लाल लकीर देखी?<br>पर्चा साथ रखिए।</h2><p>${t('A red line down the left of a strip means the medicine needs a doctor’s prescription. We mark the same medicines with the same line on this website.', 'पत्ते के बाईं ओर लाल लकीर का मतलब है कि यह दवा डॉक्टर के पर्चे पर ही मिलेगी। इस वेबसाइट पर भी ऐसी दवाओं के आगे यही लकीर दिखेगी।')}</p></div>${strip}</div></section>

<section class="person"><div class="person-p"><img src="img/pharmacist-1000.webp" srcset="img/pharmacist-600.webp 600w, img/pharmacist-1000.webp 1000w" sizes="(max-width:900px) 100vw, 50vw" width="1000" height="941" alt="The pharmacist in a white coat, standing in front of the medicine shelves" loading="lazy"></div>
<div class="person-t"><h2>${t('Not sure how to take it? Ask the pharmacist.', 'दवा कैसे लेनी है? फार्मासिस्ट से पूछिए।')}</h2><p>${t('Before food or after, with your other medicines or not: ask at the counter, or call us.', 'खाने से पहले या बाद में, दूसरी दवा के साथ या अलग: काउंटर पर पूछिए या फ़ोन कीजिए।')}</p>
${facts([['Registered pharmacist', 'रजिस्टर्ड फार्मासिस्ट', `<a href="registered-pharmacist.html">${b(S.pharmacist.name)}, ${S.pharmacist.qualification}</a>`], ['Registration number', 'रजिस्ट्रेशन नंबर', S.pharmacist.reg], ['Drug licence valid till', 'ड्रग लाइसेंस की वैधता', `<a href="license-details.html">${b(S.licence.valid)}</a>`]])}${sample}</div></section>

<section class="sec wrap order"><div class="order-t"><h2>${t('Send your list, skip the wait', 'पर्ची भेजिए, लाइन से बचिए')}</h2>
<ol><li><b>${t('Make your list', 'पर्ची बनाइए')}</b>${t('Add medicines from the search or the shelves.', 'खोज या अलमारी से दवाइयाँ जोड़िए।')}</li><li><b>${t('Send it on WhatsApp', 'WhatsApp पर भेजिए')}</b>${t('The message is written for you. Attach your prescription if you have one.', 'संदेश अपने आप लिखा मिलेगा। पर्चा हो तो उसकी फ़ोटो साथ लगाइए।')}</li><li><b>${t('Collect it, or get it delivered', 'आकर ले जाइए या घर मँगवाइए')}</b>${t('We confirm the stock and the price before you pay.', 'पैसे देने से पहले हम स्टॉक और दाम बता देते हैं।')}</li></ol>
<button class="btn green" type="button" data-open-list>${ic.list}${t('Open my list', 'मेरी पर्ची खोलें')}</button></div>
<div class="order-p">${picture('counter-630', 630, 526, 'Inside the shop: the pharmacist at the counter with full shelves behind him')}${picture('delivery-422', 422, 336, 'A screen in the shop that says Home Delivery Available')}</div></section>

<section class="sec wrap ask"><h2>${t('Common questions', 'अक्सर पूछे जाने वाले सवाल')}</h2>${faqHtml}</section>
<section class="visit"><div class="wrap visit-in"><h2 lang="hi">जेवर के मेन मार्केट में मिलते हैं।</h2><div><p>${b(S.address)}</p><p>${t('Every day, ' + hoursEn, 'हर दिन, ' + hoursHi)}</p></div><div class="acts">${callBtn('lime')}<a class="btn ghost" href="${mapsUrl}" target="_blank" rel="noopener">${t('Get directions', 'रास्ता देखें')}</a></div></div></section>`, 'home');

const row = m => `<li class="med${m.rx ? ' rx' : ''}" data-id="${m.id}" data-cat="${m.cat}" data-st="${m.status}"><div class="m-n"><h3>${t(esc(m.name), esc(m.hi))}</h3><p>${m.salt && m.salt !== m.name ? `<span>${esc(m.salt)}</span>` : ''}${m.rx ? `<em>${t('Prescription needed', 'पर्चा ज़रूरी')}</em>` : ''}</p></div><span class="m-p">${esc(m.pack)}</span><b class="m-r">${price(m.mrp)}</b><span class="st ${m.status}">${STATUS[m.status]}</span><button type="button" class="add" data-add="${m.id}" aria-pressed="false"><span class="a0">${t('Add', 'जोड़ें')}</span><span class="a1">${t('Added', 'जुड़ गई')}</span><span class="vh">${esc(m.name)}</span></button></li>`;
page('medicines', 'Medicines in stock | CareFor Medical Store, Jewar', 'दवाइयों का स्टॉक | CareFor मेडिकल स्टोर, जेवर', 'Search medicines at CareFor Medical Store, Jewar. See the salt, pack size, MRP and whether it is in stock.', `
<div class="phead"><div class="wrap"><h1>${t('Medicines', 'दवाइयाँ')}</h1><p>${t('Search in English, Hindi or Hinglish. Spelling mistakes are fine.', 'हिंदी, अंग्रेज़ी या हिंग्लिश में खोजिए। स्पेलिंग ग़लत हो तो भी चलेगा।')}</p>
<form class="bar" role="search" data-list-form><label class="vh" for="mq">${t('Search medicines', 'दवा खोजें')}</label>${ic.search}<input id="mq" type="search" autocomplete="off" data-ph-en="Medicine name or problem" data-ph-hi="दवा का नाम या तकलीफ़ लिखें" placeholder="Medicine name or problem"></form></div></div>
<div class="wrap cat-page"><aside><div class="cats" role="group" aria-label="Filter by type"><button type="button" data-cat-btn="" aria-pressed="true">${t('All medicines', 'सभी दवाइयाँ')}<span>${MEDS.length}</span></button>${catEntries.map(([n, c]) => `<button type="button" data-cat-btn="${c[0]}" aria-pressed="false">${t(esc(n), c[1])}<span>${MEDS.filter(m => m.cat === c[0]).length}</span></button>`).join('')}</div>
<p class="key">${t('A red line means a prescription is needed.', 'लाल लकीर यानी पर्चा ज़रूरी।')}</p></aside>
<div><div class="res"><p data-res aria-live="polite">${t(`${MEDS.length} medicines`, `${MEDS.length} दवाइयाँ`)}</p><label class="chk"><input type="checkbox" data-instock>${t('Hide out of stock', 'जो नहीं है उसे छिपाएँ')}</label></div>
<ul class="meds">${MEDS.map(row).join('\n')}</ul>
<div class="none" hidden data-none><h2>${t('We could not find that one', 'यह दवा सूची में नहीं मिली')}</h2><p>${t('It may still be in the shop, or we may be able to get it. Ask us on WhatsApp.', 'हो सकता है दुकान में हो, या हम मँगवा दें। WhatsApp पर पूछ लीजिए।')}</p>${waBtn('green')}</div>
<p class="note">${t(`Stock last updated on ${S.stockUpdated.en}. MRP includes all taxes. Please confirm before you travel.`, `स्टॉक का आख़िरी अपडेट: ${S.stockUpdated.hi}। MRP में सभी टैक्स शामिल हैं। आने से पहले एक बार पूछ लें।`)}</p></div></div>`);

const head = (en, hi, pen, phi) => `<div class="phead"><div class="wrap"><h1>${t(en, hi)}</h1><p>${t(pen, phi)}</p></div></div>`;

page('license-details', 'Drug licence details | CareFor Medical Store, Jewar', 'ड्रग लाइसेंस | CareFor मेडिकल स्टोर, जेवर', 'Drug licence number, holder, issuing authority and validity for CareFor Medical Store, Jewar.', `
${head('Drug licence', 'ड्रग लाइसेंस', 'Every medical store must hold a drug licence. These are the details of ours.', 'हर मेडिकल स्टोर के पास ड्रग लाइसेंस होना ज़रूरी है। हमारे लाइसेंस की जानकारी यह रही।')}
<div class="sec wrap two"><div class="cert"><div class="cert-h"><span>${t('Licence number', 'लाइसेंस नंबर')}</span><strong>${S.licence.number.split(', ').join('<br>')}</strong></div>
${facts([['Name of the pharmacy', 'दुकान का नाम', esc(S.fullName)], ['Licence holder', 'लाइसेंस धारक', b(S.licence.holder)], ['Type of licence', 'लाइसेंस का प्रकार', t('Retail drug licence (Form 20 and 21)', 'रिटेल ड्रग लाइसेंस (फ़ॉर्म 20 और 21)')], ['Licensed premises', 'लाइसेंस वाली जगह', b(S.address)], ['Issuing authority', 'जारी करने वाला विभाग', t('Food Safety and Drug Administration, Uttar Pradesh', 'खाद्य सुरक्षा एवं औषधि प्रशासन, उत्तर प्रदेश')], ['Issued on', 'जारी होने की तारीख़', b(S.licence.issued)], ['Valid till', 'वैधता', b(S.licence.valid)], ['GSTIN', 'GSTIN', S.gstin]])}${sample}</div>
<aside class="side"><h2>${t('Want to check it?', 'जाँचना चाहते हैं?')}</h2><p>${t('Ask to see the original at the counter, or check the number with the Uttar Pradesh drug licensing authority.', 'काउंटर पर असली लाइसेंस देख सकते हैं, या उत्तर प्रदेश औषधि विभाग से नंबर की पुष्टि कर सकते हैं।')}</p><p><a class="link" href="registered-pharmacist.html">${t('See the registered pharmacist', 'रजिस्टर्ड फार्मासिस्ट देखें')}</a></p></aside></div>`);

page('registered-pharmacist', 'Registered pharmacist | CareFor Medical Store, Jewar', 'रजिस्टर्ड फार्मासिस्ट | CareFor मेडिकल स्टोर, जेवर', 'Name, qualification and registration number of the pharmacist at CareFor Medical Store, Jewar.', `
<section class="person top-person"><div class="person-p"><img src="img/pharmacist-1000.webp" srcset="img/pharmacist-600.webp 600w, img/pharmacist-1000.webp 1000w" sizes="(max-width:900px) 100vw, 50vw" width="1000" height="941" alt="The pharmacist in a white coat, standing in front of the medicine shelves"></div>
<div class="person-t"><h1>${b(S.pharmacist.name)}</h1><p>${t('Registered pharmacist at CareFor. He checks prescriptions and answers questions about your medicines.', 'CareFor के रजिस्टर्ड फार्मासिस्ट। पर्चा जाँचते हैं और दवा से जुड़े सवालों के जवाब देते हैं।')}</p>
${facts([['Qualification', 'योग्यता', S.pharmacist.qualification], ['Registration number', 'रजिस्ट्रेशन नंबर', S.pharmacist.reg], ['Registered with', 'पंजीकरण', t('Uttar Pradesh Pharmacy Council', 'उत्तर प्रदेश फार्मेसी काउंसिल')], ['Status', 'स्थिति', t('Currently appointed', 'अभी कार्यरत')]])}${sample}<div class="acts">${callBtn('green')}</div></div></section>
<section class="sec wrap narrow"><h2>${t('Good to tell the pharmacist', 'फार्मासिस्ट को ये बातें ज़रूर बताएँ')}</h2><ul class="tell"><li>${t('Any medicine you are allergic to', 'किसी दवा से एलर्जी हो')}</li><li>${t('Other medicines you take every day', 'रोज़ कोई और दवा लेते हों')}</li><li>${t('If you are pregnant or breastfeeding', 'गर्भवती हों या बच्चे को दूध पिलाती हों')}</li><li>${t('If the medicine is for a child, their age and weight', 'दवा बच्चे के लिए हो तो उसकी उम्र और वज़न')}</li></ul></section>`);

page('about', 'About the shop | CareFor Medical Store, Jewar', 'दुकान के बारे में | CareFor मेडिकल स्टोर, जेवर', 'CareFor Medical Store in Main Market, Jewar, run by Naveen Kumar.', `
<section class="about"><div class="wrap about-in"><h1 lang="hi">${S.since} से जेवर की<br>अपनी दवा की दुकान।</h1><p>${t(`CareFor is a neighbourhood medical store in Main Market, Jewar, run by ${S.owner.en}. People come here for their regular medicines, for a bandage, or just to ask.`, `CareFor जेवर के मेन मार्केट में मोहल्ले का मेडिकल स्टोर है, जिसे ${S.owner.hi} चलाते हैं। कोई रोज़ की दवा लेने आता है, कोई पट्टी, और कोई बस पूछने।`)}</p></div></section>
<div class="wrap photos">${picture('shopfront-1448', 1448, 1086, 'The front of CareFor Medical Store', '')}${picture('counter-630', 630, 526, 'The pharmacist at the counter')}${picture('shelves-580', 580, 336, 'Shelves marked Prescription Medicines and OTC and Wellness')}</div>
<section class="sec wrap ask"><h2>${t('What you will find here', 'यहाँ क्या-क्या मिलता है')}</h2><ul class="kinds">${catEntries.map(([n, c]) => `<li><a href="medicines.html?cat=${c[0]}">${t(esc(n), c[1])}</a></li>`).join('')}</ul></section>
<section class="sec wrap ask nt"><h2>${t('Who runs it', 'दुकान कौन चलाता है')}</h2>${facts([['Owner', 'मालिक', b(S.owner)], ['Pharmacist', 'फार्मासिस्ट', `<a href="registered-pharmacist.html">${b(S.pharmacist.name)}</a>`], ['Drug licence', 'ड्रग लाइसेंस', `<a href="license-details.html">${t('See the details', 'जानकारी देखें')}</a>`]])}</section>`);

page('contact', 'Contact and timings | CareFor Medical Store, Jewar', 'संपर्क और समय | CareFor मेडिकल स्टोर, जेवर', 'Address, timings, phone and WhatsApp for CareFor Medical Store, Main Market, Jewar.', `
${head('Come by, call or message', 'आइए, फ़ोन कीजिए या मैसेज भेजिए', 'We are in Main Market, Jewar.', 'हम जेवर के मेन मार्केट में हैं।')}
<div class="sec wrap two contact"><div>${facts([['Address', 'पता', b(S.address)], ['Timings', 'समय', t('Every day, ' + hoursEn, 'हर दिन, ' + hoursHi) + '<br><span data-open-now></span>'], ['Phone and WhatsApp', 'फ़ोन और WhatsApp', S.phoneDisplay], ['Email', 'ईमेल', S.email]])}${sample}<div class="acts">${callBtn('green')}${waBtn('line')}<a class="btn line" href="${mapsUrl}" target="_blank" rel="noopener">${t('Get directions', 'रास्ता देखें')}</a></div></div>
<figure>${picture('shopfront-1448', 1448, 1086, 'The front of CareFor Medical Store', '')}<figcaption>${t('Look for the green signboard.', 'हरा बोर्ड देखकर पहचान लीजिए।')}</figcaption></figure></div>
<section class="sec wrap ask nt"><h2>${t('Common questions', 'अक्सर पूछे जाने वाले सवाल')}</h2>${faqHtml}</section>`);

page('privacy', 'Privacy and terms | CareFor Medical Store, Jewar', 'गोपनीयता और शर्तें | CareFor मेडिकल स्टोर, जेवर', 'How this website handles your information, and what the stock and price details mean.', `
${head('Privacy and terms', 'गोपनीयता और शर्तें', 'The short version: we do not collect anything through this website.', 'सीधी बात: इस वेबसाइट से हम आपकी कोई जानकारी नहीं लेते।')}
<div class="sec wrap prose"><h2>${t('Your list stays on your phone', 'आपकी पर्ची आपके फ़ोन में रहती है')}</h2><p>${t('The medicines you add are saved only in your browser. We see them only if you send them to us on WhatsApp. You can clear the list at any time.', 'आप जो दवाइयाँ जोड़ते हैं, वे सिर्फ़ आपके ब्राउज़र में रहती हैं। WhatsApp पर भेजने पर ही हमें दिखती हैं। पर्ची कभी भी मिटा सकते हैं।')}</p>
<h2>${t('Messages and calls', 'मैसेज और फ़ोन')}</h2><p>${t('If you message or call us, we use what you share only to answer you and prepare your medicines. WhatsApp has its own privacy policy.', 'आप जो भी बताते हैं, उसका इस्तेमाल सिर्फ़ जवाब देने और दवा तैयार करने में होता है। WhatsApp की अपनी अलग गोपनीयता नीति है।')}</p>
<h2>${t('Stock and prices', 'स्टॉक और दाम')}</h2><p>${t('Stock can change during the day. The final price is the one on the pack and your bill. Sending a list is a request, not a confirmed order.', 'दिन में स्टॉक बदल सकता है। आख़िरी दाम वही है जो पैक और बिल पर हो। पर्ची भेजना सिर्फ़ पूछताछ है, पक्का ऑर्डर नहीं।')}</p>
<h2>${t('Not medical advice', 'यह डॉक्टर की सलाह नहीं है')}</h2><p>${t('This website helps you find a medicine you already need. Ask a doctor before starting, stopping or changing one.', 'यह वेबसाइट वही दवा ढूँढने में मदद करती है जो आपको पहले से चाहिए। कोई दवा शुरू, बंद या बदलने से पहले डॉक्टर से पूछें।')}</p></div>`);

fs.writeFileSync(path.join(OUT, 'data.js'), 'window.CF=' + JSON.stringify({ demo: S.demo, wa: S.whatsapp, phone: S.phone, opens: S.opens, closes: S.closes,
  cats: Object.fromEntries(catEntries.map(([n, c]) => [c[0], { en: n, hi: c[1], k: c[2] }])),
  meds: MEDS.map(m => ({ id: m.id, en: m.name, hi: m.hi, salt: m.salt, cat: m.cat, pack: m.pack, mrp: m.mrp, rx: m.rx, st: m.status, k: m.search_words })) }) + ';\n');
fs.writeFileSync(path.join(OUT, 'img', 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="#0b3f34"/><g transform="translate(8 11)">${mark('#76d72c', '#fff', '#fff').replace(/<\/?svg[^>]*>/g, '')}</g></svg>`);
console.log(`Built 7 pages with ${MEDS.length} medicines.`);
