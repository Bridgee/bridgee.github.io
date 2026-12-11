import { gameData } from '../data/config/game.js';
import { personal } from '../data/content/personal.js';
import {
  collectedItems, dialogueIndex, getAchievements, initDOMReferences, isInDialogue, isPopupOpen,
  player, setCurrentInteraction, setDialogueState, visitedAreas,
} from '../game/engine.js';
import { closeDialog, openDialog } from '../game/dialogs.js';
import { collectItem, earnedAchievementIds, restoreEarnedAchievements, triggerAchievement, updateHUD } from '../game/entities.js';
import { showGameNotification } from '../game/notifications.js';
import { closePopup, continueDialogue, enterArea, restoreInteractionHistory, startDialogue } from '../game/ui.js';

const boardControls = {
  'papers-board': ['[data-game-action="previous-paper"]', '[data-game-action="next-paper"]'],
  'projects-board': ['[data-game-action="previous-project"]', '[data-game-action="next-project"]'],
  'news-board': ['[data-game-action="previous-news"]', '[data-game-action="next-news"]'],
  'gallery-area': ['[data-game-action="previous-photo-page"]', '[data-game-action="next-photo-page"]'],
  'music-area': ['[data-track-action="prev"]', '[data-track-action="next"]'],
};

export function connectDistrictContent(shell, onProgress, onConversationEnd) {
  initDOMReferences();
  updateHUD();
  const popup = document.querySelector('#popup');
  const popupContent = document.querySelector('#popup-content');
  const windowTitle = document.querySelector('#district-window-title');
  const dialogue = document.querySelector('#dialogue-box');
  const nextLine = document.querySelector('#continue-conversation');
  const dialogueProgress = document.querySelector('#dialogue-progress');
  const portrait = document.querySelector('#district-portrait');
  const action = document.querySelector('#world-action');
  const movementControls = action.parentElement;
  const labExperiments = document.querySelector('#lab-experiments-template');
  const world = shell.querySelector('#world-view');
  let activeNpc;
  let activeBoard;

  popup.querySelector('.popup-close').addEventListener('click', closePopup);
  new MutationObserver(() => { shell.inert = isPopupOpen || isInDialogue; })
    .observe(popup, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(() => {
    const detail = document.querySelector('body > .game-modal:not(#popup, #dialogue-box)');
    popup.inert = Boolean(detail);
    if (detail && !detail.classList.contains('district-detail')) frameDetail(detail);
  }).observe(document.body, { childList: true });
  document.querySelector('#end-conversation').addEventListener('click', endConversation);
  nextLine.addEventListener('click', advanceConversation);

  popup.addEventListener('keydown', event => {
    if (!activeBoard || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const control = popupContent.querySelector(activeBoard[event.key === 'ArrowLeft' ? 0 : 1]);
    if (!control) return;
    event.preventDefault();
    if (control.getAttribute('aria-disabled') === 'true') return;
    const focused = document.activeElement;
    control.click();
    if (!focused.isConnected) control.focus({ preventScroll: true });
  });

  popup.addEventListener('click', async event => {
    const action = event.target.closest('[data-game-action]')?.dataset.gameAction;
    if (action === 'research-roadmap') triggerAchievement('FRAMEWORK_MASTER');
    if (action === 'show-stats') {
      event.stopPropagation();
      showUtility('Player stats', `<dl><div><dt>Level</dt><dd>${player.level}</dd></div><div><dt>XP</dt><dd>${player.xp}/${player.xpToNextLevel}</dd></div><div><dt>Achievements</dt><dd>${getAchievements()}</dd></div><div><dt>Places visited</dt><dd>${visitedAreas.size}/${Object.keys(gameData.areas).length}</dd></div><div><dt>Items collected</dt><dd>${collectedItems.size}/${gameData.collectibles.length}</dd></div></dl>`);
    } else if (action === 'show-controls') {
      event.stopPropagation();
      showUtility('Controls', '<dl><div><dt>Move</dt><dd>Click or tap the ground to walk there. Use WASD, arrows, or the direction pad to take over.</dd></div><div><dt>Interact / continue</dt><dd>Space, E, or Interact. You can also select a marker.</dd></div><div><dt>Cancel / close</dt><dd>Escape, Stop walking, or the Close button</dd></div></dl>');
    } else if (action === 'copy-email') {
      event.stopPropagation();
      const email = personal.contact.email;
      const status = popupContent.querySelector('#district-contact-status');
      try {
        await navigator.clipboard.writeText(email);
        if (status.isConnected) status.textContent = `Email copied · ${email}`;
      } catch {
        if (!isPopupOpen || !status.isConnected) return;
        const panel = showUtility('Contact email', `<label for="district-email">Copy this address</label><input id="district-email" type="text" value="${email}" readonly data-dialog-initial-focus><a href="mailto:${email}">Open email app</a>`);
        const address = panel.querySelector('input');
        address.addEventListener('focus', () => {
          requestAnimationFrame(() => {
            if (document.activeElement === address) address.select();
          });
        }, { once: true });
      }
    }
  });

  function makeCloseButton(panel, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'popup-close';
    button.textContent = '×';
    button.setAttribute('aria-label', label);
    button.addEventListener('click', event => {
      event.stopPropagation();
      closeDialog(panel);
    });
    return button;
  }

  function frameDetail(panel) {
    const frame = document.createElement('div');
    frame.className = 'district-window-frame';
    const header = document.createElement('header');
    header.className = 'district-window-head';
    const body = document.createElement('div');
    body.className = 'district-window-body district-detail-body';
    body.append(...panel.childNodes);

    // Keep the shared content and actions while placing the title and exit outside the scroller.
    const title = body.querySelector('h2, h3');
    const label = panel.getAttribute('aria-label');
    const close = makeCloseButton(panel, panel.id === 'photo-modal' ? 'Close photo' : 'Close details');
    if (panel.id === 'photo-modal') body.querySelector('[id^="photo-container-"]').parentElement.lastElementChild.hidden = true;
    const initialFocus = body.querySelector('[data-dialog-initial-focus]');
    if (!initialFocus?.matches('input')) {
      initialFocus?.removeAttribute('data-dialog-initial-focus');
      close.setAttribute('data-dialog-initial-focus', '');
    }
    const heading = title ?? document.createElement('h2');
    if (!title) heading.textContent = label;
    const icon = title?.previousElementSibling;
    if (icon?.matches('div') && !icon.childElementCount && icon.textContent.trim()) {
      const iconLabel = document.createElement('span');
      iconLabel.className = 'district-window-icon';
      iconLabel.setAttribute('aria-hidden', 'true');
      iconLabel.textContent = icon.textContent;
      heading.prepend(iconLabel);
      icon.remove();
    }
    header.append(heading);
    header.append(close);
    frame.append(header, body);
    panel.classList.add('district-detail');
    panel.append(frame);
  }

  function showUtility(label, body) {
    const panel = document.createElement('div');
    panel.className = 'district-utility';
    panel.innerHTML = `<h2>${label}</h2>${body}`;
    openDialog(panel, { label });
    return panel;
  }

  function openArea(site, opener) {
    enterArea({ id: site.area }, { returnFocus: opener, fallbackFocus: world });
    activeBoard = boardControls[site.area];
    popup.dataset.area = site.area;
    popupContent.scrollTop = 0;
    const heading = popupContent.querySelector('h2');
    if (site.area === 'home-area') heading.textContent = site.name;
    windowTitle.replaceChildren(heading);
    if (site.area === 'research-area') popupContent.prepend(labExperiments.content.cloneNode(true));
    if (site.area === 'contact-area') {
      const status = document.createElement('p');
      status.id = 'district-contact-status';
      status.setAttribute('role', 'status');
      popupContent.querySelector('[data-game-action="copy-email"]').parentElement.after(status);
    }
    if (activeBoard) {
      const keys = document.createElement('p');
      keys.className = 'district-board-keys';
      keys.innerHTML = '<kbd>←</kbd> / <kbd>→</kbd> browse';
      popupContent.prepend(keys);
    }
  }

  function openConversation(marker, npc, opener) {
    activeNpc = npc;
    marker.dataset.name = npc.name;
    marker.dataset.dialogue = JSON.stringify(npc.dialogue);
    portrait.className = `district-portrait npc color-${npc.color}`;
    portrait.firstElementChild.className = `npc-sprite ${npc.sprite}`;
    startDialogue(marker);
    dialogue.append(action);
    shell.inert = true;
    shell.setAttribute('data-conversing', '');
    updateDialogueControls();
    action.toggleAttribute('data-dialog-initial-focus', action.getClientRects().length > 0);
    nextLine.toggleAttribute('data-dialog-initial-focus', !action.hasAttribute('data-dialog-initial-focus'));
    openDialog(dialogue, {
      removeOnClose: false, returnFocus: opener, fallbackFocus: world, onAfterClose: restoreConversation,
    });
  }

  function updateDialogueControls() {
    const position = dialogueIndex + 1;
    const last = position === activeNpc.dialogue.length;
    const label = last ? 'Finish' : 'Continue';
    dialogueProgress.textContent = `${position} / ${activeNpc.dialogue.length}`;
    nextLine.textContent = label;
    action.setAttribute('aria-label', `${label} conversation`);
  }

  function restoreConversation() {
    setDialogueState(false);
    setCurrentInteraction(null);
    action.removeAttribute('data-dialog-initial-focus');
    movementControls.append(action);
    activeNpc = null;
    shell.inert = false;
    shell.removeAttribute('data-conversing');
    onConversationEnd();
  }

  function endConversation() {
    closeDialog(dialogue);
  }

  function advanceConversation() {
    if (!isInDialogue) return;
    const conversation = activeNpc.name;
    continueDialogue();
    if (!isInDialogue) {
      if (['Dr. Chen', 'Luna', 'Pixel'].includes(conversation)) triggerAchievement('DEEP_THINKER');
      endConversation();
    } else updateDialogueControls();
  }

  function collect(marker, item) {
    if (collectedItems.has(marker)) return;
    marker.dataset.type = item.type;
    collectItem(marker);
    marker.disabled = true;
    if (document.activeElement === marker) world.focus({ preventScroll: true });
    if (item.type !== 'powerup') showGameNotification(`${item.icon} Item collected`, { duration: 1400 });
  }

  function restoreProgress(progress, explored, pickups) {
    const { level, xp, xpToNextLevel, achievements } = progress;
    Object.assign(player, { level, xp, xpToNextLevel });
    const areas = explored.flatMap(site => site.area ? [site.area] : []);
    const people = explored.flatMap(site => site.npc ? [site.npc.name] : []);
    for (const area of areas) visitedAreas.add(area);
    for (const marker of pickups) {
      collectedItems.add(marker);
      marker.remove();
    }
    restoreInteractionHistory(areas, people);
    restoreEarnedAchievements(achievements);
    updateHUD();
    new MutationObserver(onProgress).observe(document.querySelector('#score'), { childList: true });
  }

  function explorationProgress() {
    return { level: player.level, xp: player.xp, achievements: earnedAchievementIds() };
  }

  return {
    openArea, closePopup, openConversation, endConversation, advanceConversation, collect, restoreProgress, explorationProgress,
    get popupOpen() { return isPopupOpen; },
    get conversing() { return isInDialogue; },
    get walkSpeed() { return 5.1 * player.speed / gameData.player.speed; },
  };
}
