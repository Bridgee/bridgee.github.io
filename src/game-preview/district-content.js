import { gameData } from '../data/config/game.js';
import { personal } from '../data/content/personal.js';
import {
  collectedItems, currentInteraction, dialogueIndex, getAchievements, initDOMReferences, isInDialogue, isPopupOpen,
  player, setCurrentInteraction, setDialogueState, visitedAreas,
} from '../game/engine.js';
import { closeDialog, openDialog } from '../game/dialogs.js';
import { collectItem, earnedAchievementIds, restoreEarnedAchievements, triggerAchievement, updateHUD } from '../game/entities.js';
import { showGameNotification } from '../game/notifications.js';
import { closePopup, continueDialogue, enterArea, restoreInteractionHistory, startDialogue } from '../game/ui.js';

export function connectDistrictContent(shell, onProgress) {
  initDOMReferences();
  updateHUD();
  const popup = document.querySelector('#popup');
  const popupContent = document.querySelector('#popup-content');
  const dialogue = document.querySelector('#dialogue-box');
  const nextLine = document.querySelector('#continue-conversation');
  const labExperiments = document.querySelector('#lab-experiments-template');
  const world = shell.querySelector('#world-view');
  let returnFocus;

  popup.querySelector('.popup-close').addEventListener('click', closePopup);
  new MutationObserver(() => { shell.inert = isPopupOpen || isInDialogue; })
    .observe(popup, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(() => {
    popup.inert = Boolean(document.querySelector('body > .game-modal:not(#popup)'));
    const photo = document.querySelector('#photo-modal');
    if (photo && !photo.querySelector('button')) photo.prepend(makeCloseButton(photo, 'Close photo'));
  }).observe(document.body, { childList: true });
  document.querySelector('#end-conversation').addEventListener('click', endConversation);
  nextLine.addEventListener('click', advanceConversation);

  popup.addEventListener('click', async event => {
    const action = event.target.closest('[data-game-action]')?.dataset.gameAction;
    if (action === 'research-roadmap') triggerAchievement('FRAMEWORK_MASTER');
    if (action === 'show-stats') {
      event.stopPropagation();
      showUtility('Player stats', `<dl><div><dt>Level</dt><dd>${player.level}</dd></div><div><dt>XP</dt><dd>${player.xp}/${player.xpToNextLevel}</dd></div><div><dt>Achievements</dt><dd>${getAchievements()}</dd></div><div><dt>Places visited</dt><dd>${visitedAreas.size}/${Object.keys(gameData.areas).length}</dd></div><div><dt>Items collected</dt><dd>${collectedItems.size}/${gameData.collectibles.length}</dd></div></dl>`);
    } else if (action === 'show-controls') {
      event.stopPropagation();
      showUtility('Controls', '<dl><div><dt>Move</dt><dd>WASD, arrow keys, or the direction pad</dd></div><div><dt>Interact / continue</dt><dd>Space, E, or Interact. You can also select a marker.</dd></div><div><dt>Close</dt><dd>Escape or the Close button</dd></div></dl>');
    } else if (action === 'copy-email') {
      event.stopPropagation();
      const email = personal.contact.email;
      try {
        await navigator.clipboard.writeText(email);
        showGameNotification(`Email copied · ${email}`, { duration: 2400 });
      } catch {
        if (isPopupOpen) showUtility('Contact email', `<p><a href="mailto:${email}">${email}</a></p>`);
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

  function showUtility(label, body) {
    const panel = document.createElement('div');
    panel.className = 'district-utility';
    panel.innerHTML = `<h2>${label}</h2>${body}`;
    panel.prepend(makeCloseButton(panel, `Close ${label.toLowerCase()}`));
    openDialog(panel, { label });
  }

  function openArea(site) {
    enterArea({ id: site.area });
    popupContent.scrollTop = 0;
    if (site.area === 'research-area') popupContent.querySelector('h2').after(labExperiments.content.cloneNode(true));
  }

  function openConversation(marker, npc) {
    returnFocus = document.activeElement;
    marker.dataset.name = npc.name;
    marker.dataset.dialogue = JSON.stringify(npc.dialogue);
    startDialogue(marker);
    shell.inert = true;
    nextLine.focus({ preventScroll: true });
  }

  function restoreConversationFocus() {
    shell.inert = false;
    const target = returnFocus && !returnFocus.hidden && shell.contains(returnFocus) ? returnFocus : world;
    target.focus({ preventScroll: true });
  }

  function endConversation() {
    if (!isInDialogue) return;
    dialogue.style.display = 'none';
    setDialogueState(false);
    setCurrentInteraction(null);
    restoreConversationFocus();
  }

  function advanceConversation() {
    if (!isInDialogue) return;
    const conversation = currentInteraction.element.dataset.name;
    const hadLastLine = dialogueIndex + 1 === gameData.npcs.find(npc => npc.name === conversation).dialogue.length;
    continueDialogue();
    if (hadLastLine) {
      if (['Dr. Chen', 'Luna', 'Pixel'].includes(conversation)) triggerAchievement('DEEP_THINKER');
      restoreConversationFocus();
    }
  }

  function collect(marker, item) {
    if (collectedItems.has(marker)) return;
    marker.dataset.type = item.type;
    collectItem(marker);
    marker.disabled = true;
    if (document.activeElement === marker) world.focus({ preventScroll: true });
    showGameNotification(item.type === 'powerup' ? 'Speed boost · 8 seconds' : `${item.icon} Item collected`, { duration: 1400 });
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
