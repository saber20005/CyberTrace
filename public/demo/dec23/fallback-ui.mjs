import {createFallback} from "./fallback-engine.mjs";
const $ = id => document.getElementById(id);
const command = $("command"), output = $("output"), findings = $("findings");
const commandForm = $("command-form"), reportForm = $("findings-form");
const runButton = commandForm.querySelector("button"), submitButton = reportForm.querySelector("button");
let engine = createFallback(), history = [], cursor = 0;
function write(text, isCommand = false) {
  const row = document.createElement("div");
  row.className = isCommand ? "entry command-entry" : "entry";
  row.textContent = text;
  output.append(row);
  while (output.childElementCount > 100) output.firstElementChild.remove();
  output.scrollTop = output.scrollHeight;
}
function render() {
  const state = engine.state();
  $("progress").textContent = state.submitted ? "المهمة مكتملة" : state.complete ? "تمت قراءة السجلين؛ اكتب تقريرك." : "أسطر الأدلة المفحوصة: " + state.inspected.length + " من 8";
}
function reset() {
  engine = createFallback();
  history = []; cursor = 0;
  output.replaceChildren();
  findings.value = ""; findings.readOnly = false; command.value = "";
  submitButton.disabled = false;
  $("findings-status").textContent = ""; $("review").hidden = true; $("reference").textContent = "";
  write("CyberTrace INC-0417 backup shell — simulated / read-only");
  render();
}
commandForm.addEventListener("submit", event => {
  event.preventDefault();
  const value = command.value.trim();
  command.value = "";
  if (!value) return;
  history.push(value); if (history.length > 60) history.shift(); cursor = history.length;
  if (value === "clear") output.replaceChildren();
  else {write($("prompt").textContent + " " + value, true); write(engine.run(value));}
  render(); command.focus();
});
command.addEventListener("keydown", event => {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  cursor = Math.max(0, Math.min(history.length, cursor + (event.key === "ArrowUp" ? -1 : 1)));
  command.value = history[cursor] || "";
});
reportForm.addEventListener("submit", event => {
  event.preventDefault();
  const result = engine.submit(findings.value);
  $("findings-status").textContent = result.message;
  if (!result.ok) return;
  findings.readOnly = true; submitButton.disabled = true;
  $("reference").textContent = result.reference; $("review").hidden = false;
  render();
});
$("reset").addEventListener("click", () => {
  if (findings.value.trim() && !confirm("إعادة التحقيق ومسح تقريرك المحلي؟")) return;
  reset(); command.focus();
});
reset();
runButton.disabled = false; $("reset").disabled = false;
