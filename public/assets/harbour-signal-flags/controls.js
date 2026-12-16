const locker = byId('locker');
const opener = byId('open-locker');
const guideTab = byId('show-guide');
const flagsTab = byId('show-flags');
const guidePanel = byId('guide');
const flagGrid = byId('flag-grid');
const tray = byId('selected-flags');
const raise = byId('raise-flags');
const lower = byId('lower-flags');
const clear = byId('clear-flags');
const pause = byId('pause');
const fullscreen = byId('fullscreen');
const fullscreenScene = canvas.closest('main');
const announcement = byId('announcement');
const sceneStatus = byId('scene-status');
const backgroundPicker = byId('background-picker');
const backgroundOpener = byId('open-backgrounds');
const backgroundOptions = byId('background-options');
const replyCaptions = byId('show-reply-captions');
const backgroundPreference = 'harbour-background';
const replyCaptionPreference = 'harbour-reply-captions';
const originalSceneLabel = canvas.getAttribute('aria-label');
const MAX_FLAGS = 3;
let selection = [];
let raised = false;

function makeButton(label, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  return button;
}

for (const signal of guide) {
  const entry = makeButton('', 'preset');
  const text = document.createElement('span');
  const label = document.createElement('strong');
  const code = document.createElement('small');
  label.textContent = signal.label;
  code.textContent = signal.hoist.join('');
  text.append(label, code);
  entry.append(flagRow(signal.hoist), text);
  entry.setAttribute('aria-pressed', 'false');
  entry.addEventListener('click', () => {
    selection = [...signal.hoist];
    renderTray();
    announcement.textContent = `${signal.hoist.map(nameOf).join(', ')} ready to raise.`;
  });
  guidePanel.append(entry);
}

for (const code of availableFlags) {
  const button = makeButton(code, 'flag-choice');
  button.setAttribute('aria-label', `Add ${nameOf(code)} flag`);
  button.prepend(flagThumbnail(code));
  button.addEventListener('click', () => {
    if (selection.length === MAX_FLAGS) return;
    selection.push(code);
    renderTray();
    announcement.textContent = `${nameOf(code)} added to position ${selection.length}.`;
    if (button.disabled) raise.focus();
  });
  flagGrid.append(button);
}

function switchPanel(chooseGuide) {
  guideTab.setAttribute('aria-pressed', String(chooseGuide));
  flagsTab.setAttribute('aria-pressed', String(!chooseGuide));
  guidePanel.hidden = !chooseGuide;
  flagGrid.hidden = chooseGuide;
}

function setLocker(open, focus = true) {
  if (open) setBackgroundPicker(false, false);
  locker.hidden = !open;
  opener.setAttribute('aria-expanded', String(open));
  if (focus) (open ? (guidePanel.hidden ? flagsTab : guideTab) : opener).focus();
}

function setBackgroundPicker(open, focus = true) {
  if (open) setLocker(false, false);
  backgroundPicker.hidden = !open;
  backgroundOpener.setAttribute('aria-expanded', String(open));
  if (focus) (open ? backgroundOptions.querySelector('[aria-pressed="true"]') : backgroundOpener)?.focus();
}

function selectBackground(id) {
  scene.backgroundId = id;
  for (const option of backgroundOptions.children) {
    option.setAttribute('aria-pressed', String(option.dataset.background === id));
  }
  canvas.setAttribute('aria-label', id === 'original'
    ? originalSceneLabel
    : `${backgrounds[id].label} with a flagpole and passing ships`);
  scheduleFrame();
}

for (const [id, background] of Object.entries(backgrounds)) {
  const option = makeButton('', 'background-option');
  const preview = document.createElement('img');
  const label = document.createElement('span');
  option.dataset.background = id;
  preview.alt = '';
  preview.src = backgroundImages[id].src;
  label.textContent = background.label;
  option.append(preview, label);
  option.addEventListener('click', () => {
    selectBackground(id);
    try {
      localStorage.setItem(backgroundPreference, id);
    } catch {
      // A local file can run with browser storage disabled.
    }
    announcement.textContent = `${background.label} selected.`;
    setBackgroundPicker(false);
  });
  backgroundOptions.append(option);
}

let savedBackground;
try {
  savedBackground = localStorage.getItem(backgroundPreference);
  replyCaptions.checked = localStorage.getItem(replyCaptionPreference) !== 'off';
} catch {
  // The preferences still work for the current session.
}
selectBackground(Object.hasOwn(backgrounds, savedBackground) ? savedBackground : 'original');
replyBubble.hidden = !replyCaptions.checked;

function orderAction(code, glyph, action, index, disabled) {
  const button = makeButton(glyph, '');
  const verb = action === 'up' ? 'Move up' : action === 'down' ? 'Move down' : 'Remove';
  button.setAttribute('aria-label', `${verb} ${nameOf(code)}`);
  button.title = `${verb} ${nameOf(code)}`;
  button.dataset.action = action;
  button.dataset.index = index;
  button.disabled = disabled;
  button.addEventListener('click', () => {
    const destination = index + (action === 'up' ? -1 : 1);
    if (action === 'remove') selection.splice(index, 1);
    else [selection[index], selection[destination]] = [selection[destination], selection[index]];
    renderTray();
    const restoreIndex = action === 'remove' ? Math.min(index, selection.length - 1) : destination;
    const same = tray.querySelector(`[data-index="${restoreIndex}"][data-action="${action}"]:not(:disabled)`);
    const alternative = tray.querySelector(`[data-index="${restoreIndex}"]:not(:disabled)`);
    (same || alternative || (guidePanel.hidden ? flagsTab : guideTab)).focus();
    announcement.textContent = action === 'remove'
      ? `${nameOf(code)} removed.`
      : `${nameOf(code)} moved to position ${destination + 1}.`;
  });
  return button;
}

function renderTray() {
  tray.replaceChildren();
  selection.forEach((code, index) => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    const actions = document.createElement('span');
    label.textContent = nameOf(code);
    actions.className = 'order-actions';
    actions.append(
      orderAction(code, '↑', 'up', index, index === 0),
      orderAction(code, '↓', 'down', index, index === selection.length - 1),
      orderAction(code, '×', 'remove', index, false),
    );
    row.append(flagThumbnail(code), label, actions);
    tray.append(row);
  });
  [...guidePanel.children].forEach((entry, index) => entry.setAttribute('aria-pressed', String(matches(selection, guide[index]))));
  [...flagGrid.children].forEach((button) => { button.disabled = selection.length === MAX_FLAGS; });
  byId('tray-hint').hidden = selection.length !== 0;
  clear.disabled = selection.length === 0;
  raise.disabled = selection.length === 0;
  lower.disabled = !raised;
}

scene.onMessage = (visible, spoken) => {
  sceneStatus.textContent = visible;
  sceneStatus.hidden = !visible;
  if (spoken) announcement.textContent = spoken;
};

opener.addEventListener('click', () => setLocker(locker.hidden));
byId('close-locker').addEventListener('click', () => setLocker(false));
backgroundOpener.addEventListener('click', () => setBackgroundPicker(backgroundPicker.hidden));
byId('close-backgrounds').addEventListener('click', () => setBackgroundPicker(false));
guideTab.addEventListener('click', () => switchPanel(true));
flagsTab.addEventListener('click', () => switchPanel(false));
replyCaptions.addEventListener('change', () => {
  replyBubble.hidden = !replyCaptions.checked;
  try {
    localStorage.setItem(replyCaptionPreference, replyCaptions.checked ? 'on' : 'off');
  } catch {
    // A local file can run with browser storage disabled.
  }
  scheduleFrame();
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!backgroundPicker.hidden) setBackgroundPicker(false);
  else if (!locker.hidden) setLocker(false);
});
clear.addEventListener('click', () => {
  selection = [];
  renderTray();
  (guidePanel.hidden ? flagsTab : guideTab).focus();
});
raise.addEventListener('click', () => {
  if (!selection.length) return;
  raised = true;
  setHoist(selection);
  renderTray();
  setLocker(false);
});
lower.addEventListener('click', () => {
  raised = false;
  setHoist([]);
  renderTray();
  setLocker(false);
});

function updatePauseLabel() {
  const label = scene.paused ? 'Play scene' : 'Pause scene';
  pause.classList.toggle('is-paused', scene.paused);
  pause.setAttribute('aria-label', label);
  pause.title = label;
}

pause.addEventListener('click', () => {
  togglePause(!scene.paused);
  updatePauseLabel();
});
reduceMotion.addEventListener('change', (event) => {
  togglePause(event.matches);
  updatePauseLabel();
});
updatePauseLabel();

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await fullscreenScene.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    announcement.textContent = 'Fullscreen is unavailable here.';
  }
});
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
  fullscreen.setAttribute('aria-label', label);
  fullscreen.title = label;
});

renderTray();
