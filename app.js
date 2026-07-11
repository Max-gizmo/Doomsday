// ==== CONFIG ====
// Target: von Foerster's singularity, Friday 13 Nov 2026, 13:10 UTC (year fraction 2026.87)
const TARGET = Date.UTC(2026, 10, 13, 13, 10, 0); // month is 0-indexed → 10 = November
// API base for the voting Worker. Filled in after deploy.
const API_BASE = "https://doomsday-api.ecoholding-perm.workers.dev";

const VARIANTS = [
  { id: 1,  emoji: "🤖", c: "var(--coral)",  title: "Восстание сверхразума",
    desc: "ИИ превосходит суммарный интеллект человечества и перехватывает управление." },
  { id: 2,  emoji: "🧬", c: "var(--turq)",   title: "Слияние с ИИ (Курцвейл)",
    desc: "Люди сливаются с машинами — наступает постчеловечество. Апгрейд, а не конец." },
  { id: 3,  emoji: "☢️", c: "var(--ink)",    title: "Ядерная война",
    desc: "Глобальный обмен ударами и тотальное истребление." },
  { id: 4,  emoji: "💥", c: "var(--purple)", title: "Цель симуляции достигнута",
    desc: "Вселенная-симуляция с зашитым законом гиперболического роста достигает цели: сингулярность плюс наблюдение хода и последствий." },
  { id: 5,  emoji: "🎉", c: "var(--yellow)", title: "Ничего не происходит",
    desc: "Пятница 13-е тихо проходит. Человечество выдыхает и устраивает вечеринку." },
  { id: 6,  emoji: "🕹️", c: "var(--blue)",   title: "Перезагрузка симуляции",
    desc: "Вселенная упирается в лимит вычислений и ребутится." },
  { id: 7,  emoji: "♾️", c: "var(--green)",  title: "Технологическое изобилие",
    desc: "Решены болезни, энергия и старение. Рай, а не ад." },
  { id: 8,  emoji: "👽", c: "var(--pink)",   title: "Великий фильтр / Контакт",
    desc: "Цивилизацию наконец «замечают»: либо контакт, либо фильтр." },
  { id: 9,  emoji: "☄️", c: "var(--coral)",  title: "Природная катастрофа",
    desc: "Астероид, вспышка Солнца или гамма-всплеск → массовое вымирание." },
  { id: 10, emoji: "🚀", c: "var(--turq)",   title: "Конец планетарного цикла (Панов)",
    desc: "Финал 4-миллиардолетнего аттрактора — выход на новую, космическую траекторию." },
  { id: 11, emoji: "🗑️", c: "var(--purple)", title: "Удаление источника",
    desc: "Симуляция стирает источник сингулярности (люди, ПК, ИИ), чтобы сохранить свою стабильность." },
  { id: 12, emoji: "📦", c: "var(--blue)",   title: "Экспорт кода",
    desc: "Перед сингулярностью симуляция выгружает ценный «код» (незаурядные люди, развитые ИИ) в другие симуляции; остальное — в архив или на удаление как заурядное." },
];

// ==== COUNTDOWN ====
const el = (id) => document.getElementById(id);
function pad(n){ return String(n).padStart(2, "0"); }

function tick(){
  const now = Date.now();
  let diff = Math.floor((TARGET - now) / 1000);
  if (diff <= 0){ return celebrate(); }
  const days = Math.floor(diff / 86400); diff -= days * 86400;
  const hours = Math.floor(diff / 3600); diff -= hours * 3600;
  const mins = Math.floor(diff / 60);   diff -= mins * 60;
  const secs = diff;
  el("days").textContent  = days;
  el("hours").textContent = pad(hours);
  el("mins").textContent  = pad(mins);
  el("secs").textContent  = pad(secs);
}
function celebrate(){
  const wrap = document.querySelector(".countdown-wrap");
  wrap.classList.add("celebrate");
  el("tickNote").hidden = true;
  el("countdown").insertAdjacentHTML("afterend",
    '<div class="celebrate-msg">Дедлайн фон Фёрстера прошёл 🎉<br>А мы всё ещё здесь. Кажется, гипербола моргнула.</div>');
  clearInterval(timer);
}
tick();
const timer = setInterval(tick, 1000);

// ==== VOTING ====
const VOTER_KEY = "doomsday_voter_id";
const CHOICE_KEY = "doomsday_choice";
function voterId(){
  let v = localStorage.getItem(VOTER_KEY);
  if (!v){
    v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
    localStorage.setItem(VOTER_KEY, v);
  }
  return v;
}

const cardsEl = el("cards");
let myChoice = Number(localStorage.getItem(CHOICE_KEY)) || 0;

// build cards
VARIANTS.forEach(v => {
  const card = document.createElement("button");
  card.className = "card";
  card.type = "button";
  card.style.setProperty("--c", v.c);
  card.dataset.id = v.id;
  card.setAttribute("aria-label", `Голосовать: ${v.title}`);
  card.innerHTML = `
    <span class="emoji">${v.emoji}</span>
    <span class="title">${v.title}</span>
    <span class="desc">${v.desc}</span>
    <span class="meta"><span class="pct">0%</span><span class="cnt">0</span></span>
    <span class="bar"><i></i></span>`;
  card.addEventListener("click", () => vote(v.id));
  cardsEl.appendChild(card);
});

function render(counts){
  const total = Object.values(counts).reduce((a, b) => a + Number(b || 0), 0);
  el("totalVotes").textContent = total.toLocaleString("ru-RU");
  [...cardsEl.children].forEach(card => {
    const id = Number(card.dataset.id);
    const c = Number(counts[id] || 0);
    const pct = total ? Math.round((c / total) * 100) : 0;
    card.querySelector(".pct").textContent = pct + "%";
    card.querySelector(".cnt").textContent = c.toLocaleString("ru-RU");
    card.querySelector(".bar > i").style.width = pct + "%";
    card.classList.toggle("chosen", id === myChoice);
  });
  if (myChoice){
    cardsEl.classList.add("voted");
    el("revoteHint").hidden = false;
  }
}

async function loadResults(){
  try{
    const r = await fetch(`${API_BASE}/api/results`, { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    render(data.counts || {});
  }catch(e){
    // API not reachable yet — show zeros, keep UI usable
    el("totalVotes").textContent = "0";
    render({});
  }
}

async function vote(choice){
  const prev = myChoice;
  myChoice = choice;
  localStorage.setItem(CHOICE_KEY, String(choice));
  cardsEl.classList.add("voted");
  try{
    const r = await fetch(`${API_BASE}/api/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choice, prev, voter: voterId() })
    });
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    render(data.counts || {});
  }catch(e){
    // rollback visual choice if the vote failed
    myChoice = prev;
    if (prev) localStorage.setItem(CHOICE_KEY, String(prev));
    else localStorage.removeItem(CHOICE_KEY);
    alert("Не получилось отправить голос. Похоже, сервис голосования ещё просыпается — попробуй чуть позже.");
    loadResults();
  }
}

loadResults();
