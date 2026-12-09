const minutes = document.querySelector('#minutes');
const clock = document.querySelector('#clock');
const status = document.querySelector('#status');
const start = document.querySelector('#start');
let timer;
let deadline;

function update() {
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  clock.value = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  if (seconds === 0 && timer) {
    clearInterval(timer);
    timer = undefined;
    start.disabled = false;
    status.textContent = '计时结束';
  }
}

function reset() {
  clearInterval(timer);
  timer = undefined;
  start.disabled = false;
  status.textContent = '';
  const duration = minutes.checkValidity() && minutes.value ? minutes.valueAsNumber : 25;
  deadline = Date.now() + duration * 60_000;
  update();
}

start.addEventListener('click', () => {
  if (!minutes.reportValidity() || !minutes.value) return;
  reset();
  start.disabled = true;
  timer = setInterval(update, 200);
});
document.querySelector('#reset').addEventListener('click', reset);
minutes.addEventListener('change', reset);
