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
  u.pitch = 0.3;
  u.rate = 0.9;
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

$("text").onkeydown = ev => {
  if (ev.key === "Enter") {
    awakeUntil = Date.now() + 1000;
    run($("text").value);
    $("text").value = "";
  }
};
