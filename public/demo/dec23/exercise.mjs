import {cases, validResponse, decisionText} from "./cases.mjs";
const $ = id => document.getElementById(id);
let index = 0, submitted = false;
const form = $("response"), fields = $("fields");
function showCase() {
  submitted = false;
  form.reset(); fields.disabled = false;
  $("exercise").hidden = false; $("done").hidden = true; $("feedback").hidden = true;
  $("hint").hidden = true; $("hint").textContent = ""; $("hint-button").setAttribute("aria-expanded", "false"); $("error").textContent = "";
  const item = cases[index];
  $("step-label").textContent = "الحالة " + (index + 1) + " من " + cases.length;
  $("progress").value = index; $("case-title").textContent = item.title; $("context").textContent = item.context;
  $("lines").replaceChildren();
  item.lines.forEach(([line], i) => {
    const label = document.createElement("label"); label.className = "line";
    const input = document.createElement("input"); input.type = "radio"; input.name = "evidence"; input.value = String(i); input.required = true;
    const code = document.createElement("code"); code.textContent = line;
    label.append(input, code); $("lines").append(label);
  });
  $("case-title").focus();
}
$("hint-button").addEventListener("click", () => {
  $("hint").textContent = cases[index].hint;
  $("hint").hidden = !$("hint").hidden;
  $("hint-button").setAttribute("aria-expanded", String(!$("hint").hidden));
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (submitted) return;
  const values = new FormData(form);
  const line = values.has("evidence") ? Number(values.get("evidence")) : -1;
  const decision = values.get("decision");
  if (!validResponse(index, line, $("supports").value, $("limits").value, decision)) {
    $("error").textContent = "اختر دليلًا وقرارًا واكتب تبريرًا وحدودًا من خمس محارف على الأقل لكل حقل.";
    return;
  }
  submitted = true; fields.disabled = true; $("error").textContent = "";
  $("line-explanation").textContent = "حدود الدليل الذي اخترته: " + cases[index].lines[line][1];
  $("case-explanation").textContent = cases[index].explanation;
  $("decision-explanation").textContent = decisionText(index, decision);
  $("progress").value = index + 1; $("feedback").hidden = false;
  $("next").textContent = index + 1 === cases.length ? "إنهاء الرحلة" : "الحالة التالية";
  $("feedback-title").focus();
});
$("next").addEventListener("click", () => {
  if (!submitted) return;
  if (index + 1 < cases.length) { index++; showCase(); }
  else {
    form.reset(); $("exercise").hidden = true; $("done").hidden = false;
    $("done-title").focus();
  }
});
$("restart").addEventListener("click", () => { index = 0; showCase(); });
showCase();
