// Wake word, small talk and voice choice
let awakeUntil = 0;
const baseRun = run;

const pick = document.createElement("select");
pick.style.cssText = "width:90%;padding:12px;background:#200;color:#fff;border:1px solid #f43;border-radius:30px";
document.querySelector("details").appendChild(pick);
function loadVoices() {
  const list = speechSynthesis.getVoices().filter(v => v.lang.startsWith("en") || v.lang.startsWith("hi"));
  if (!list.length) return;
  pick.innerHTML = "";
  list.forEach(v => pick.add(new Option(v.name + " (" + v.lang + ")", v.name)));
  const saved = localStorage.getItem("voice");
  const female = list.find(v => /\bmale\b|david|daniel|mark|ravi|rishi/i.test(v.name));
  if (list.some(v => v.name === saved)) pick.value = saved;
  else if (female) pick.value = female.name;
}
speechSynthesis.onvoiceschanged = loadVoices;
loadVoices();
pick.onchange = () => { localStorage.setItem("voice", pick.value); say("This is my voice."); };

say = function (t) {
  $("log").textContent = t;
  speechSynthesis.cancel();
  if (rec) rec.abort();
  const u = new SpeechSynthesisUtterance(t);
  const v = speechSynthesis.getVoices().find(v => v.name === pick.value);
  if (v) { u.voice = v; u.lang = v.lang; }
  u.pitch = 1;
  u.rate = 1;
  speaking = true;
  mode = "SPEAKING";
  const done = () => { speaking = false; mode = "STANDBY"; awakeUntil = Date.now() + 12000; };
  u.onend = done;
  u.onerror = done;
  speechSynthesis.speak(u);
};

const talk = [
  [/how are you/, "I am doing great. How can I help you?"],
  [/who are you|your name/, "I am Ultron, your assistant."],
  [/^(hello|hi|hey)\b|are you there/, "I am here. What do you need?"],
  [/thank/, "You are welcome."],
  [/joke/, "Why did the computer feel cold? It left its Windows open."],
  [/date|what day/, () => "Today is " + new Date().toDateString()],
  [/good (morning|night|evening)/, "Same to you."]
];

run = async function (text) {
  let c = text.trim().replace(/[.?!]+$/, "");
  $("you").textContent = c;
  const name = $("name").value.toLowerCase();
  const wake = new RegExp("^(?:(?:hey|ok|okay) )?(?:" + name.replace(/[^a-z0-9 ]/g, "") + "|ultron|altron|ultran)\\b[ ,]*", "i");
  const named = wake.test(c);
  if (!named && Date.now() > awakeUntil) {
    $("log").textContent = "Say \"" + $("name").value + "\" to wake me.";
    return;
  }
  c = c.replace(wake, "");
  awakeUntil = Date.now() + 12000;
  if (!c) return say("Yes, I am listening.");
  const hit = talk.find(([r]) => r.test(c.toLowerCase()));
  if (hit) return say(typeof hit[1] === "function" ? hit[1]() : hit[1]);
  return baseRun($("name").value + " " + c);
};

// ElevenLabs voice (Raghav). The API key stays in this browser only.
const browserSay = say;
const elKey = document.createElement("input");
elKey.type = "password";
elKey.placeholder = "ElevenLabs API key";
elKey.value = localStorage.getItem("elkey") || "";
elKey.onchange = () => { localStorage.setItem("elkey", elKey.value.trim()); say("Hello, this is my new voice."); };
document.querySelector("details").appendChild(elKey);
const player = new Audio();

say = async function (t) {
  const key = localStorage.getItem("elkey");
  if (!key) return browserSay(t);
  $("log").textContent = t;
  speechSynthesis.cancel();
  player.pause();
  if (rec) rec.abort();
  speaking = true;
  mode = "THINKING";
  const done = () => { speaking = false; mode = "STANDBY"; awakeUntil = Date.now() + 12000; };
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/4BoDaQ6aygOP6fpsUmJe", {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: t, model_id: "eleven_flash_v2_5" })
    });
    if (!r.ok) throw Error("ElevenLabs error " + r.status);
    player.src = URL.createObjectURL(await r.blob());
    player.onended = done;
    player.onerror = done;
    mode = "SPEAKING";
    await player.play();
  } catch (err) {
    speaking = false;
    browserSay(t);
    $("log").textContent = t + " (" + err.message + ")";
  }
};

// Free answers from Wikipedia when no AI key is set
async function lookup(c) {
  const q = c.replace(/^(?:(?:what|who|where) (?:is|are|was|were)|tell me about|explain)\s+/i, "");
  try {
    const r = await fetch("https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&prop=extracts&exintro&explaintext&exsentences=2&gsrsearch=" + encodeURIComponent(q));
    const data = await r.json();
    const page = data.query && Object.values(data.query.pages)[0];
    say(page && page.extract ? "From Wikipedia: " + page.extract : "I could not find that. Add a free AI key in Settings so I can answer anything.");
  } catch (err) {
    say("I could not connect to the internet.");
  }
}

// Direct commands (no wake word) and several tasks in one sentence
const isTask = c => /^(open|search|play|call|message)\b/i.test(c);

function tidy(part) {
  let c = part.trim().replace(/[.?!]+$/, "");
  c = c.replace(/^(?:(?:hey|ok|okay|ultron|altron|please|can you|could you|will you|just)\b[ ,]*)+/i, "");
  const hi = c.match(/^(.+?) (?:open karo|kholo|khol do|chalu karo)$/i);
  return hi ? "open " + hi[1] : c;
}

function nextTask() {
  const q = JSON.parse(sessionStorage.getItem("queue") || "[]");
  if (!q.length || speaking || document.hidden) return;
  const c = q.shift();
  sessionStorage.setItem("queue", JSON.stringify(q));
  baseRun(c);
}
window.addEventListener("pageshow", () => setTimeout(nextTask, 700));
document.addEventListener("visibilitychange", () => setTimeout(nextTask, 700));

run = async function (text) {
  $("you").textContent = text;
  const named = /\b(ultron|altron|ultran)\b/i.test(text);
  const parts = text.split(/\s+(?:and then|and|then|aur)\s+(?=(?:open|search|play|call|message|tell|what)\b)/i).map(tidy);
  const tasks = [], answers = [], other = [];
  for (const c of parts) {
    const hit = talk.find(([r]) => r.test(c.toLowerCase()));
    if (isTask(c)) tasks.push(c);
    else if (/\btime\b/i.test(c)) answers.push(new Date().toLocaleTimeString());
    else if (hit) answers.push(typeof hit[1] === "function" ? hit[1]() : hit[1]);
    else if (c) other.push(c);
  }
  if (!tasks.length && !answers.length) {
    if (named && !other.length) return say("Yes?");
    if (other.length && (named || Date.now() < awakeUntil || /^(what|who|where|when|why|how|tell|explain)\b/i.test(other[0]))) return baseRun($("name").value + " " + other.join(" and "));
    $("log").textContent = "Heard: " + text;
    return;
  }
  sessionStorage.setItem("queue", JSON.stringify(tasks));
  if (answers.length) say(answers.join(". "));
  const wait = setInterval(() => { if (!speaking) { clearInterval(wait); nextTask(); } }, 100);
};

$("text").onkeydown = ev => {
  if (ev.key === "Enter") {
    awakeUntil = Date.now() + 1000;
    run($("text").value);
    $("text").value = "";
  }
};
