 "use strict";

/* ========= Default-Produkte ========= */
const DEFAULT_PRODUCTS = [
  { id:"kip1000", name:"Kip 1000", cat:1, base:175 },
  { id:"kip50",   name:"Kip 50",   cat:1, base:50  },
  { id:"digi",     name:"Digi",          cat:2, base:65 },
  { id:"digiPrem", name:"Digi Premium",  cat:2, base:80 },
  { id:"mobileM", name:"Mobile M", cat:3, base:112 },
  { id:"mobileS", name:"Mobile S", cat:3, base:89  },
  { id:"mobileXS",name:"Mobile XS",cat:3, base:69  },
  { id:"familyL", name:"Family L", cat:3, base:60  },
  { id:"familyM", name:"Family M", cat:3, base:38  },
  { id:"familyS", name:"Family S", cat:3, base:25  },
  { id:"upsell",  name:"Upsell",   cat:4, base:50  },
  { id:"multi",   name:"Multi",    cat:5, base:15  },
  { id:"kas",     name:"Kas",      cat:6, base:30  },
];

const CAT_LABEL = {1:"Kategorie 1",2:"Kategorie 2",3:"Kategorie 3",4:"Kategorie 4",5:"Kategorie 5",6:"Kategorie 6"};
const STATUS_OPTIONS = ["terminiert","Tech. bestellt","installiert","storniert"];

const store = {
  get(key, fallback){ try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; }catch{ return fallback; } },
  set(key, val){ localStorage.setItem(key, JSON.stringify(val)); }
};
function loadProducts(){
  const saved = store.get("products", null);
  if(!saved) return DEFAULT_PRODUCTS.map(p=>({...p}));
  const byId = Object.fromEntries(DEFAULT_PRODUCTS.map(p=>[p.id,p]));
  return Object.keys(byId).map(id=>{
    const base = byId[id];
    const ov = saved.find(s=>s.id===id) || {};
    return { ...base, ...ov };
  });
}
let PRODUCTS = loadProducts();
let CARDS = store.get("cards", []);
let APPTS = store.get("appts", []);

function categoryCount(cat, cards=CARDS){
  return cards.reduce((sum,card)=>{
    if(card.status==="storniert") return sum;
    for(const pid in card.items){
      const p = PRODUCTS.find(x=>x.id===pid);
      if(p && p.cat===cat) sum += card.items[pid];
    }
    return sum;
  },0);
}
function perContractBonusByCategory(cards=CARDS){
  const c1 = categoryCount(1,cards);
  const c2 = categoryCount(2,cards);
  const c3 = categoryCount(3,cards);
  const c4 = categoryCount(4,cards);
  const c5 = categoryCount(5,cards);
  const b = {1:0,2:0,3:0,4:0,5:0,6:0};
  if(c1>=30) b[1]=50; else if(c1>=20) b[1]=40; else if(c1>=10) b[1]=30;
  if(c2>=30) b[2]=50; else if(c2>=20) b[2]=40; else if(c2>=10) b[2]=30;
  if(c3>=15) b[3]=35; else if(c3>=10) b[3]=25; else if(c3>=5)  b[3]=15;
  if(c1>=10){ if(c4>=20) b[4]=20; else if(c4>=15) b[4]=15; else if(c4>=10) b[4]=10; }
  if(c2>=10){ if(c5>=20) b[5]=20; else if(c5>=15) b[5]=15; else if(c5>=10) b[5]=10; }
  return b;
}
function computeTotals(cards=CARDS){
  const bonusPerCat = perContractBonusByCategory(cards);
  let base=0, bonus=0;
  for(const card of cards){
    if(card.status==="storniert") continue;
    for(const pid in card.items){
      const qty = card.items[pid];
      const p = PRODUCTS.find(x=>x.id===pid);
      base  += qty * p.base;
      bonus += qty * (bonusPerCat[p.cat]||0);
    }
  }
  return { base, bonus, total: base+bonus };
}

const GROUPS = [
  { id:"kip",    label:"Kip",    hue:190, cat:1, sources:["kip1000","kip50"] },
  { id:"digi",   label:"Digi",   hue:260, cat:2, sources:["digi","digiPrem"] },
  { id:"mobile", label:"Mobile", hue:140, cat:3, sources:["mobileM","mobileS","mobileXS"] },
  { id:"family", label:"Family", hue:30,  cat:3, sources:["familyL","familyM","familyS"] },
  { id:"upsell", label:"Upsell", hue:20,  cat:4, sources:["upsell"] },
  { id:"multi",  label:"Multi",  hue:50,  cat:5, sources:["multi"] },
  { id:"kas",    label:"Kas",    hue:0,   cat:6, sources:["kas"] },
];
function aggregateCountsByGroup(cards=CARDS){
  const result = Object.fromEntries(GROUPS.map(g=>[g.id,0]));
  for(const card of cards){
    if(card.status==="storniert") continue;
    for(const g of GROUPS){
      for(const pid of g.sources){
        result[g.id] += (card.items[pid]||0);
      }
    }
  }
  return result;
}

const view = document.getElementById("view");
function setActiveNav(hash){
  document.querySelectorAll(".bottomnav a").forEach(a=>a.classList.remove("active"));
  if(hash.startsWith("#/register")) document.getElementById("nav-register").classList.add("active");
  if(hash.startsWith("#/kalender")) document.getElementById("nav-kalender").classList.add("active");
  if(hash.startsWith("#/zaehler"))  document.getElementById("nav-zaehler").classList.add("active");
  if(hash.startsWith("#/status"))   document.getElementById("nav-status").classList.add("active");
}
function route(){
  const hash = location.hash || "#/register";
  setActiveNav(hash);
  if(hash.startsWith("#/register")) renderRegister();
  else if(hash.startsWith("#/kalender")) renderKalender();
  else if(hash.startsWith("#/zaehler")) renderZaehler();
  else if(hash.startsWith("#/status")) renderStatus();
}
window.addEventListener("hashchange", route);

const dlgSettings = document.getElementById("settings");
document.getElementById("btnSettings").onclick = () => {
  buildProductEditor();
  dlgSettings.showModal();
};
dlgSettings.addEventListener("close", ()=>{});

function buildProductEditor(){
  const host = document.getElementById("productEditor");
  host.innerHTML = "";
  const hdr1 = document.createElement("div"); hdr1.className="hdr"; hdr1.textContent="Produkt";
  const hdr2 = document.createElement("div"); hdr2.className="hdr"; hdr2.textContent="Kategorie";
  const hdr3 = document.createElement("div"); hdr3.className="hdr"; hdr3.textContent="Basis (€)";
  host.append(hdr1,hdr2,hdr3);

  PRODUCTS.forEach(p=>{
    const name = document.createElement("input"); name.type="text"; name.value=p.name; name.dataset.id=p.id;
    const cat  = document.createElement("div");  cat.textContent = `Kat ${p.cat}`;
    const base = document.createElement("input"); base.type="number"; base.min="0"; base.value=p.base; base.dataset.id=p.id;
    host.append(name, cat, base);
  });

  document.getElementById("btnSaveProducts").onclick = ()=>{
    const newList = PRODUCTS.map(p=>{
      const nameEl = host.querySelector(`input[type="text"][data-id="${p.id}"]`);
      const baseEl = host.querySelector(`input[type="number"][data-id="${p.id}"]`);
      return { ...p, name:nameEl.value.trim()||p.name, base: Math.max(0, parseInt(baseEl.value||"0",10)) };
    });
    PRODUCTS = newList;
    store.set("products", newList);
    alert("Gespeichert.");
    dlgSettings.close();
    route();
  };
  document.getElementById("btnResetProducts").onclick = ()=>{
    if(!confirm("Produktliste auf Standard zurücksetzen?")) return;
    PRODUCTS = DEFAULT_PRODUCTS.map(p=>({...p}));
    store.set("products", PRODUCTS);
    buildProductEditor();
  };
  document.getElementById("btnResetCounters").onclick = resetCountersToZero;
}

function resetCountersToZero(){
  const totals = {};
  for(const g of GROUPS){
    for(const pid of g.sources){ totals[pid]=0; }
  }
  for(const c of CARDS){
    if(c.status==="storniert") continue;
    for(const pid in c.items){ totals[pid] = (totals[pid]||0) + c.items[pid]; }
  }
  const diffNeg = {};
  Object.keys(totals).forEach(pid=>{
    if(totals[pid]!==0) diffNeg[pid] = -totals[pid];
  });
  if(Object.keys(diffNeg).length===0){ alert("Zähler stehen bereits auf 0."); return; }
  const id = "_ADJUST_";
  const now = new Date();
  const adj = { id, name:"Korrektur", address:"", date: now.toISOString().slice(0,10), time: now.toTimeString().slice(0,5), status:"terminiert", items: diffNeg };
  const idx = CARDS.findIndex(c=>c.id===id);
  if(idx>=0) CARDS[idx]=adj; else CARDS.push(adj);
  store.set("cards", CARDS);
  alert("Zähler auf 0 gesetzt.");
  dlgSettings.close();
  location.hash = "#/zaehler";
}

function renderRegister(){
  view.innerHTML = "";
  const params = new URLSearchParams(location.hash.split("?")[1]||"");
  const editId = params.get("id");
  const editing = editId ? CARDS.find(c=>c.id===editId) : null;
  const tmp = editing ? JSON.parse(JSON.stringify(editing)) : { name:"", address:"", date:"", time:"", status:STATUS_OPTIONS[0], items:{} };

  const head = document.createElement("div");
  head.className = "card";
  head.innerHTML = `<h2>${editing? "Register bearbeiten":"Neue Registerkarte"}</h2>
  <p class="small">Name & Adresse sind Pflicht. Termin (Datum & Uhrzeit) sind empfohlen.</p>`;
  view.appendChild(head);

  const client = document.createElement("div");
  client.className = "card grid grid-2";
  client.innerHTML = `
    <div class="grid">
      <label>Kundenname</label>
      <input type="text" id="c-name" value="${tmp.name}" placeholder="z. B. Max Mustermann" />
      <label>Adresse</label>
      <input type="text" id="c-address" value="${tmp.address||""}" placeholder="Straße, PLZ Ort" />
    </div>
    <div class="grid grid-2">
      <div>
        <label>Installation (Datum)</label>
        <input type="date" id="c-date" value="${tmp.date||""}" />
      </div>
      <div>
        <label>Uhrzeit</label>
        <input type="time" id="c-time" value="${tmp.time||""}" />
      </div>
      <div style="grid-column:1/-1">
        <label>Status</label>
        <select id="c-status">
          ${STATUS_OPTIONS.map(s=>`<option ${tmp.status===s?'selected':''}>${s}</option>`).join("")}
        </select>
      </div>
    </div>`;
  view.appendChild(client);

  const kipCard = document.createElement("div");
  kipCard.className = "card";
  const kipSelected = tmp.items.kip1000? "kip1000" : tmp.items.kip50? "kip50" : "";
  kipCard.innerHTML = `<h2>${CAT_LABEL[1]} – Kip (0/1)</h2>
    <div class="grid grid-2">
      <div>
        <label>Variante</label>
        <select id="kipVariant">
          <option value="">Keine</option>
          <option value="kip50"   ${kipSelected==="kip50"?'selected':''}>${getName("kip50")}</option>
          <option value="kip1000" ${kipSelected==="kip1000"?'selected':''}>${getName("kip1000")}</option>
        </select>
      </div>
      <div>
        <label>Menge</label>
        <input type="number" id="kipQty" min="0" max="1" value="${kipSelected?1:0}" />
      </div>
    </div>`;
  view.appendChild(kipCard);

  const k2 = document.createElement("div");
  k2.className = "card";
  k2.innerHTML = `<h2>${CAT_LABEL[2]} (0/1 je Produkt)</h2>`;
  ["digi","digiPrem"].forEach(pid=>{
    const p = getP(pid);
    const row = document.createElement("div"); row.className="grid grid-2";
    row.innerHTML = `
      <div><strong>${p.name}</strong> <span class="badge" style="background:#8b5cf6">${p.base} €</span></div>
      <div><input id="qty-${pid}" type="number" min="0" max="1" value="${tmp.items[pid]||0}"/></div>`;
    k2.appendChild(row);
  });
  view.appendChild(k2);

  const k3 = document.createElement("div");
  k3.className = "card";
  k3.innerHTML = `<h2>${CAT_LABEL[3]} (mehrere möglich)</h2>`;
  ["mobileM","mobileS","mobileXS","familyL","familyM","familyS"].forEach(pid=>{
    const p = getP(pid);
    const row = document.createElement("div"); row.className="grid grid-2";
    row.innerHTML = `
      <div><strong>${p.name}</strong> <span class="badge" style="background:#22c55e">${p.base} €</span></div>
      <div><input id="qty-${pid}" type="number" min="0" value="${tmp.items[pid]||0}"/></div>`;
    k3.appendChild(row);
  });
  view.appendChild(k3);

  const k4 = document.createElement("div");
  k4.className = "card";
  const p4 = getP("upsell");
  k4.innerHTML = `<h2>${CAT_LABEL[4]}</h2>
    <div class="grid grid-2">
      <div><strong>${p4.name}</strong> <span class="badge" style="background:#f97316">${p4.base} €</span></div>
      <div><input id="qty-upsell" type="number" min="0" max="1" value="${tmp.items.upsell||0}"/></div>
    </div>`;
  view.appendChild(k4);

  const k5 = document.createElement("div");
  k5.className="card";
  const p5 = getP("multi");
  k5.innerHTML = `<h2>${CAT_LABEL[5]} (mehrere möglich)</h2>
    <div class="grid grid-2">
      <div><strong>${p5.name}</strong> <span class="badge" style="background:#eab308">${p5.base} €</span></div>
      <div><input id="qty-multi" type="number" min="0" value="${tmp.items.multi||0}"/></div>
    </div>`;
  view.appendChild(k5);

  const k6 = document.createElement("div");
  k6.className="card";
  const p6 = getP("kas");
  k6.innerHTML = `<h2>${CAT_LABEL[6]}</h2>
    <div class="grid grid-2">
      <div><strong>${p6.name}</strong> <span class="badge" style="background:#ef4444">${p6.base} €</span></div>
      <div><input id="qty-kas" type="number" min="0" max="1" value="${tmp.items.kas||0}"/></div>
    </div>`;
  view.appendChild(k6);

  const actions = document.createElement("div");
  actions.className = "card flex right";
  actions.innerHTML = `
    <button class="btn secondary" id="reset">${editing? "Abbrechen":"Zurücksetzen"}</button>
    <button class="btn" id="save">${editing? "Änderungen speichern":"Registerkarte speichern"}</button>`;
  view.appendChild(actions);

  document.getElementById("reset").onclick = ()=> route();
  document.getElementById("save").onclick = ()=>{
    tmp.name = getVal("c-name").trim();
    tmp.address = getVal("c-address").trim();
    tmp.date = getVal("c-date");
    tmp.time = getVal("c-time");
    tmp.status = document.getElementById("c-status").value;
    tmp.items = {};

    const kv = document.getElementById("kipVariant").value;
    const kq = parseInt(getVal("kipQty")||"0",10);
    if(kv && kq>0) tmp.items[kv] = 1;

    ["digi","digiPrem","upsell","kas"].forEach(pid=>{
      const el = document.getElementById(`qty-${pid}`);
      if(el){
        const v = Math.min(parseInt(el.value||"0",10), 1);
        if(v>0) tmp.items[pid]=1;
      }
    });
    ["mobileM","mobileS","mobileXS","familyL","familyM","familyS","multi"].forEach(pid=>{
      const el = document.getElementById(`qty-${pid}`);
      if(el){
        const v = Math.max(0, parseInt(el.value||"0",10));
        if(v>0) tmp.items[pid]=v;
      }
    });

    if(!tmp.name){ alert("Bitte Kundenname eingeben."); return; }
    if(!tmp.address){ alert("Bitte Adresse eingeben."); return; }
    if((tmp.date && !tmp.time) || (!tmp.date && tmp.time)){ alert("Bitte Termin vollständig (Datum und Uhrzeit) oder leer lassen."); return; }
    if(Object.keys(tmp.items).length===0){ alert("Bitte mindestens ein Produkt auswählen."); return; }

    if(editing){
      const idx = CARDS.findIndex(c=>c.id===editId);
      CARDS[idx] = { id: editId, ...tmp };
      const aIdx = APPTS.findIndex(a=>a.id===editId);
      if(tmp.date && tmp.time){
        const ap = { id: editId, title: tmp.name, date: tmp.date, time: tmp.time };
        if(aIdx>=0) APPTS[aIdx]=ap; else APPTS.push(ap);
      } else {
        if(aIdx>=0) APPTS.splice(aIdx,1);
      }
    } else {
      const id = crypto.randomUUID?.() || String(Date.now());
      CARDS.push({ id, ...tmp });
      if(tmp.date && tmp.time) APPTS.push({ id, title: tmp.name, date: tmp.date, time: tmp.time });
    }
    store.set("cards", CARDS); store.set("appts", APPTS);
    alert(editing? "Änderungen gespeichert." : "Gespeichert!");
    location.hash = "#/zaehler";
  };

  function getVal(id){ const el = document.getElementById(id); return el ? el.value : ""; }
}

function renderKalender(){
  view.innerHTML = "";
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<h2>Kalender</h2>`;
  if(APPTS.length===0){
    card.innerHTML += `<p class="small">Noch keine Termine.</p>`;
  } else {
    let html = `<table class="table"><thead><tr><th>Kunde</th><th>Datum</th><th>Uhrzeit</th></tr></thead><tbody>`;
    APPTS.slice().sort((a,b)=> (a.date+a.time).localeCompare(b.date+b.time))
      .forEach(a=> html += `<tr><td>${a.title}</td><td>${a.date}</td><td>${a.time}</td></tr>`);
    html += `</tbody></table>`;
    card.innerHTML += html;
  }
  view.appendChild(card);
}

function renderZaehler(){
  view.innerHTML = "";
  const sums = computeTotals();
  const sumBox = document.createElement("div");
  sumBox.className = "card";
  sumBox.innerHTML = `
    <h2>Zähler</h2>
    <div class="totalBox">
      <span>💰 Gesamte Provision</span>
      <strong>${fmtEUR(sums.total)}</strong>
    </div>
    <div class="small">inkl. Zuschläge: ${fmtEUR(sums.bonus)}</div>`;
  view.appendChild(sumBox);

  const counts = aggregateCountsByGroup();
  const gBox = document.createElement("div");
  gBox.className = "card";
  gBox.innerHTML = `<h3>Verkäufe gesamt</h3>`;
  GROUPS.forEach(g=>{
    const qty = counts[g.id]||0;
    const light = Math.max(40, 92 - qty * 2.5);
    const fg = light < 60 ? "#fff" : "#111";
    const row = document.createElement("div");
    row.className = "counterRow";
    row.innerHTML = `
      <div>${g.label}</div>
      <div class="counterValue" style="background: hsl(${g.hue},85%,${light}%); color:${fg}">${qty}</div>`;
    gBox.appendChild(row);
  });
  view.appendChild(gBox);
}

function renderStatus(){
  view.innerHTML = "";
  const head = document.createElement("div");
  head.className = "card";
  head.innerHTML = `<h2>Status</h2>
    <div class="grid grid-2">
      <div>
        <input id="search" type="text" placeholder="Suche: Name, Adresse, Status..." />
      </div>
      <div class="flex right">
        <button class="btn ghost" id="btnExport">CSV exportieren</button>
      </div>
    </div>`;
  view.appendChild(head);

  const list = document.createElement("div"); list.className="card";
  view.appendChild(list);

  function refresh(){
    const q = (document.getElementById("search").value||"").toLowerCase();
    let rows = CARDS.slice().filter(c=>c.id!=="_ADJUST_");
    rows = rows.filter(c=>{
      const prodTxt = Object.entries(c.items).map(([pid,q])=>`${getName(pid)} × ${q}`).join(", ");
      const txt = `${c.name} ${c.address||""} ${c.status} ${prodTxt}`.toLowerCase();
      return txt.includes(q);
    });

    let html = `<table class="table"><thead>
      <tr><th>Kunde</th><th>Adresse</th><th>Produkte</th><th>Status</th><th>Aktion</th></tr>
    </thead><tbody>`;
    rows.forEach(c=>{
      const itemsTxt = Object.entries(c.items).map(([pid,qty])=>`${getName(pid)} × ${qty} (${fmtEUR(getP(pid).base)})`).join(", ");
      html += `<tr>
        <td>${c.name}</td>
        <td>${c.address||"-"}</td>
        <td>${itemsTxt||"-"}</td>
        <td>
          <select class="statusSel" data-id="${c.id}">
            ${STATUS_OPTIONS.map(s=>`<option ${c.status===s?'selected':''}>${s}</option>`).join("")}
          </select>
        </td>
        <td class="flex">
          <button class="btn ghost" data-edit="${c.id}">Bearbeiten</button>
          <button class="btn ghost" data-del="${c.id}">Löschen</button>
        </td>
      </tr>`;
    });
    html += `</tbody></table>`;
    list.innerHTML = html;
  }
  refresh();

  head.querySelector("#search").addEventListener("input", refresh);

  list.addEventListener("change",(e)=>{
    const id = e.target.getAttribute?.("data-id");
    if(!id) return;
    const val = e.target.value;
    const idx = CARDS.findIndex(c=>c.id===id);
    if(idx<0) return;
    const prev = CARDS[idx].status;
    CARDS[idx].status = val;
    if(val==="storniert"){
      APPTS = APPTS.filter(a=>a.id!==id);
    }
    store.set("cards", CARDS); store.set("appts", APPTS);
    refresh();
  });

  list.addEventListener("click",(e)=>{
    const del = e.target.getAttribute?.("data-del");
    const edit= e.target.getAttribute?.("data-edit");
    if(del){
      if(!confirm("Diese Registerkarte löschen?")) return;
      CARDS = CARDS.filter(x=>x.id!==del);
      APPTS = APPTS.filter(x=>x.id!==del);
      store.set("cards", CARDS); store.set("appts", APPTS);
      refresh(); return;
    }
    if(edit){ location.hash = `#/register?id=${edit}`; }
  });

  head.querySelector("#btnExport").onclick = ()=>{
    const rows = CARDS.filter(c=>c.id!=="_ADJUST_");
    const header = ["Name","Adresse","Status","Datum","Uhrzeit","Produkte"];
    const lines = [header.join(";")];
    rows.forEach(c=>{
      const prods = Object.entries(c.items).map(([pid,qty])=>{
        const p = getP(pid);
        return `${p.name} × ${qty} (${p.base} €)`;
      }).join(", ");
      lines.push([csv(c.name), csv(c.address||""), csv(c.status), csv(c.date||""), csv(c.time||""), csv(prods)].join(";"));
    });
    const blob = new Blob([lines.join("\\n")], {type:"text/csv;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kunden-status.csv";
    document.body.appendChild(a); a.click(); a.remove();
  };
}

function getP(id){ return PRODUCTS.find(p=>p.id===id); }
function getName(id){ const p = getP(id); return p? p.name : id; }
function fmtEUR(n){ return new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n||0); }
function csv(s){ return `\"${String(s).replace(/\"/g,'\"\"')}\"`; }

route();
