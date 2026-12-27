export function physicsPanel(read, store) {
  const el = (id) => document.getElementById(id)
  const panel = el('settings')
  const controls = { speed: 1, acceleration: 1 }
  function toggle(show = panel.hidden) {
    panel.hidden = !show
    el('tune').setAttribute('aria-expanded', String(show))
  }
  for (const name of Object.keys(controls)) {
    const slider = el(name)
    slider.value = read(name) ?? 1
    function update() {
      controls[name] = slider.valueAsNumber
      el(name + '-val').textContent = controls[name].toFixed(2) + '×'
    }
    slider.oninput = () => {
      update()
      store(name, slider.value)
    }
    update()
  }
  el('defaults').onclick = () => {
    for (const name of Object.keys(controls)) {
      el(name).value = 1
      el(name).oninput()
    }
  }
  el('tune').onclick = () => toggle()
  el('close-debug').onclick = () => toggle(false)
  return { controls, toggle, visible: () => !panel.hidden }
}
