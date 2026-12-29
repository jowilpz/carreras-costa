import { presets, toggles, volumes, type Quality, type Settings, type Toggle, type Volume } from '../config/settings';

/** Crea los controles de ajustes. `onChange` avisa de cambios en los gráficos y `onVolume`, en el sonido. */
export function createSettingsPanel(settings: Settings, onChange: () => void, onVolume: () => void) {
  const qualityButtons = new Map<Quality, HTMLButtonElement>();
  const switches = new Map<Toggle, HTMLInputElement>();

  const refresh = () => {
    for (const [quality, button] of qualityButtons) {
      button.setAttribute('aria-pressed', String(quality === settings.quality));
    }
    for (const [name, input] of switches) input.checked = settings[name];
  };

  for (const quality of Object.keys(presets) as Quality[]) {
    const button = document.createElement('button');
    button.textContent = presets[quality].label;
    button.addEventListener('click', () => {
      settings.quality = quality;
      Object.assign(settings, presets[quality].toggles);
      refresh();
      onChange();
    });
    qualityButtons.set(quality, button);
    document.getElementById('quality')!.append(button);
  }

  for (const name of Object.keys(volumes) as Volume[]) {
    const label = document.createElement('label');
    label.className = 'setting';
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min: '0', max: '1', step: '0.05', value: String(settings[name]) });
    input.addEventListener('input', () => {
      settings[name] = Number(input.value);
      onVolume();
    });
    label.append(volumes[name], input);
    document.getElementById('toggles')!.append(label);
  }

  for (const name of Object.keys(toggles) as Toggle[]) {
    const label = document.createElement('label');
    label.className = 'setting';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.addEventListener('change', () => {
      settings[name] = input.checked;
      onChange();
    });
    label.append(toggles[name], input);
    switches.set(name, input);
    document.getElementById('toggles')!.append(label);
  }
  refresh();
}
