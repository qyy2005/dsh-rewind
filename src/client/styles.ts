/**
 * Client plugin styling: one injected `<style>` tag (scoped class names),
 * following the dsh design tokens (`--dsw-*`) so the per-message action, the
 * mode popover, the failure toast and the settings card blend with the
 * conversation chrome.
 *
 * @module dsh-rewind/client/styles
 */

/** Class names shared between the injected DOM and the stylesheet. */
export const CLASS = {
  action: 'dsh-rewind-action',
  popover: 'dsh-rewind-popover',
  popoverTitle: 'dsh-rewind-popover-title',
  popoverTarget: 'dsh-rewind-popover-target',
  popoverOption: 'dsh-rewind-popover-option',
  popoverOptionLabel: 'dsh-rewind-popover-option-label',
  popoverOptionHint: 'dsh-rewind-popover-option-hint',
  popoverOptionStatus: 'dsh-rewind-popover-option-status',
  popoverImpact: 'dsh-rewind-popover-impact',
  popoverNote: 'dsh-rewind-popover-note',
  popoverActions: 'dsh-rewind-popover-actions',
  popoverPrimary: 'dsh-rewind-popover-primary',
  popoverGhost: 'dsh-rewind-popover-ghost',
  guardHint: 'dsh-rewind-guard-hint',
  edit: 'dsh-rewind-edit',
  editHeader: 'dsh-rewind-edit-header',
  editMark: 'dsh-rewind-edit-mark',
  editTime: 'dsh-rewind-edit-time',
  editClose: 'dsh-rewind-edit-close',
  editNote: 'dsh-rewind-edit-note',
  editInput: 'dsh-rewind-edit-input',
  editTools: 'dsh-rewind-edit-tools',
  editAddButton: 'dsh-rewind-edit-add-button',
  editPlus: 'dsh-rewind-edit-plus',
  editAddLabel: 'dsh-rewind-edit-add-label',
  editTip: 'dsh-rewind-edit-tip',
  editAttach: 'dsh-rewind-edit-attach',
  editAttachHint: 'dsh-rewind-edit-attach-hint',
  editChip: 'dsh-rewind-edit-chip',
  editChipThumb: 'dsh-rewind-edit-chip-thumb',
  editChipPlaceholder: 'dsh-rewind-edit-chip-placeholder',
  editChipRemove: 'dsh-rewind-edit-chip-remove',
  editDropping: 'dsh-rewind-edit-dropping',
  editFiles: 'dsh-rewind-edit-files',
  editFilesSummaryText: 'dsh-rewind-edit-files-summary-text',
  editBreakdown: 'dsh-rewind-edit-breakdown',
  editBrk: 'dsh-rewind-edit-brk',
  editBrkSep: 'dsh-rewind-edit-brk-sep',
  editChevron: 'dsh-rewind-edit-chevron',
  editFileList: 'dsh-rewind-edit-file-list',
  editFilePath: 'dsh-rewind-edit-file-path',
  editFileTag: 'dsh-rewind-edit-file-tag',
  editError: 'dsh-rewind-edit-error',
  editBar: 'dsh-rewind-edit-bar',
  editSpacer: 'dsh-rewind-edit-spacer',
  editSwitch: 'dsh-rewind-edit-switch',
  editSwitchLabel: 'dsh-rewind-edit-switch-label',
  editTrack: 'dsh-rewind-edit-track',
  editKbd: 'dsh-rewind-edit-kbd',
  editSend: 'dsh-rewind-edit-send',
} as const

/** One injected stylesheet (scoped under `.dsh-rewind-*`). */
export const STYLE = `
/* The official action chrome, value for value: the action is Copy's peer in the
   same 28px row, so a different box, glyph scale, or resting tier would read as
   a different kind of control. */
.dsh-rewind-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(28px + var(--dsh-content-font-delta, 0px));
  height: calc(28px + var(--dsh-content-font-delta, 0px));
  padding: 6px;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.dsh-rewind-action svg {
  width: calc(15px + var(--dsh-content-font-delta, 0px));
  height: calc(15px + var(--dsh-content-font-delta, 0px));
}
@media (hover: hover) {
  .dsh-rewind-action:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-secondary);
  }
}

.dsh-rewind-popover {
  position: fixed;
  z-index: 1100;
  box-sizing: border-box;
  /* Keep the plugin's 300px panel width while using the official anchor
     sizing model; max-content lets long impact paths size up to that cap. */
  width: max-content;
  min-width: min(300px, calc(100vw - 24px));
  max-width: min(300px, calc(100vw - 24px));
  padding: 16px;
  border: 0;
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-3));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  isolation: isolate;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  /* Elevated surface: match the menu cards' l2 scrollbar tokens. */
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
  box-shadow: var(--dsw-elevation-prominent);
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  overflow-x: hidden;
  overflow-y: auto;
  height: fit-content;
  min-height: 0;
  margin: 0;
}
.dsh-rewind-popover-title {
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
}
.dsh-rewind-popover-target {
  margin: 2px 0 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  word-break: break-all;
  /* The full message sits above the popover; two lines are enough context. */
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.dsh-rewind-popover-option {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  margin: 0 0 2px;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-rewind-popover-option:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
}
/* Arrow navigation moves real focus, so the focused row carries the pointer's
   fill and the browser ring is suppressed: in dark mode the UA two-tone ring
   draws its dark half against the filled row and reads as a residue edge (the
   harness Menu suppresses it the same way). */
.dsh-rewind-popover-option:focus-visible:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
  outline: none;
}
.dsh-rewind-popover-option:disabled {
  cursor: default;
}
/* Mute the disabled label, not the hint that carries the probe's reason. */
.dsh-rewind-popover-option:disabled .dsh-rewind-popover-option-label {
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-popover-option-label {
  font-weight: 500;
}
.dsh-rewind-popover-option-hint {
  font-size: 12px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
}
/* The both row's hint is the probe's status line: keep it on one line so the
   settle cannot resize the panel. */
.dsh-rewind-popover-option-status {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-rewind-popover-impact {
  margin: 4px 0 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--dsw-alias-interactive-bg-hover);
  font-size: 12px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  white-space: pre-wrap;
  max-height: 160px;
  overflow: auto;
}
.dsh-rewind-popover-note {
  margin-top: 6px;
  font-size: 11px;
  line-height: 15px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-popover-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.dsh-rewind-popover-primary,
.dsh-rewind-popover-ghost {
  height: 28px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  font: inherit;
  cursor: pointer;
}
.dsh-rewind-popover-primary {
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
}
.dsh-rewind-popover-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover);
}
.dsh-rewind-popover-primary:disabled {
  opacity: 0.4;
  cursor: default;
}
.dsh-rewind-popover-ghost {
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-popover-ghost:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-rewind-popover-ghost:active {
  background: var(--dsw-alias-interactive-bg-active);
}

.dsh-rewind-guard-hint {
  position: fixed;
  z-index: 1000;
  max-width: min(440px, calc(100vw - 24px));
  padding: 8px 12px;
  border: 0;
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-3));
  backdrop-filter: var(--dsw-menu-backdrop-filter);
  isolation: isolate;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-panel);
  font-size: 13px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  pointer-events: none;
}

/* ---- Plugin configuration form ---- */
/* Only the card's own controls: the two switch rows, their hints, and the divider. */
.dsh-rewind-settings-divider {
  border-top: 1px solid var(--dsw-alias-border-l2);
}
.dsh-rewind-settings-section {
  display: grid;
  gap: 6px;
  padding: 12px 0;
}
.dsh-rewind-settings-toggle-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsw-alias-label-primary);
}
.dsh-rewind-settings-toggle-label {
  flex: 1;
  min-width: 0;
}
.dsh-rewind-settings-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-tertiary);
}

/* ---- Edit-and-resend dialog · Nocturne (fork addition) ----
   A dark composer-floating card drawn from the user's bookmarked UI
   (React Bits Prompt Bar, Graphical, Appllama): the card itself is the
   writing surface, no second filled box inside it, a round + button for
   images, hairline-separated lists, and one violet accent only where a
   state is on. Every colour is a --dsw-* token, so the same structure
   follows the app's light and dark themes. */
.dsh-rewind-popover.dsh-rewind-edit {
  width: min(460px, calc(100vw - 24px));
  min-width: min(460px, calc(100vw - 24px));
  max-width: min(460px, calc(100vw - 24px));
  padding: 18px 18px 15px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 22px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-3));
  box-shadow: var(--dsw-elevation-prominent);
  overflow: hidden;
}
.dsh-rewind-popover.dsh-rewind-edit [hidden] {
  display: none !important;
}
.dsh-rewind-popover.dsh-rewind-edit.dsh-rewind-edit-dropping {
  border-color: var(--dsw-alias-state-done-primary);
}
.dsh-rewind-edit-header {
  display: flex;
  align-items: center;
  gap: 9px;
}
.dsh-rewind-edit-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  margin-right: 1px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-edit-header .dsh-rewind-popover-title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  letter-spacing: -0.01em;
  color: var(--dsw-alias-label-primary);
}
.dsh-rewind-edit-time {
  margin-right: 2px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}
.dsh-rewind-edit-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}
.dsh-rewind-edit-close:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-edit-close:focus-visible {
  outline: 2px solid var(--dsw-alias-state-done-primary);
  outline-offset: 1px;
}
.dsh-rewind-edit-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 9px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-edit-note svg {
  flex: none;
  margin-top: 3px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-input {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-height: 64px;
  max-height: 260px;
  margin: 15px 0 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  caret-color: var(--dsw-alias-state-done-primary);
  font: inherit;
  font-size: 14.5px;
  line-height: 25px;
  letter-spacing: 0.003em;
  resize: none;
  outline: none;
}
.dsh-rewind-edit-input:focus-visible {
  outline: none;
}
.dsh-rewind-edit-tools {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 16px;
}
.dsh-rewind-edit-add-button {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  cursor: pointer;
  border-radius: 999px;
}
.dsh-rewind-edit-add-button:disabled {
  opacity: 0.45;
  cursor: default;
}
.dsh-rewind-edit-add-button:focus-visible {
  outline: none;
}
.dsh-rewind-edit-add-button:focus-visible .dsh-rewind-edit-plus {
  outline: 2px solid var(--dsw-alias-state-done-primary);
  outline-offset: 2px;
}
.dsh-rewind-edit-plus {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-primary);
  transition: background 120ms ease, box-shadow 120ms ease, color 120ms ease;
}
.dsh-rewind-edit-add-button:hover:not(:disabled) .dsh-rewind-edit-plus {
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
}
.dsh-rewind-edit-dropping .dsh-rewind-edit-plus {
  box-shadow: inset 0 0 0 1.5px var(--dsw-alias-state-done-primary);
  color: var(--dsw-alias-state-done-primary);
}
.dsh-rewind-edit-add-label {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0.01em;
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-edit-tip {
  margin-left: auto;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  letter-spacing: 0.02em;
}
.dsh-rewind-edit-attach {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.dsh-rewind-edit-chip {
  position: relative;
  flex: none;
  width: 46px;
  height: 46px;
  border-radius: 12px;
  overflow: hidden;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
  box-shadow: 0 0 0 1px var(--dsw-alias-border-l2), 0 2px 6px rgba(0, 0, 0, 0.18);
}
.dsh-rewind-edit-chip-thumb {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.dsh-rewind-edit-chip-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 9px;
  letter-spacing: 0.08em;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-chip-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 72%, transparent);
  color: var(--dsw-alias-label-primary-foreground);
  cursor: pointer;
  opacity: 0.92;
  transition: opacity 120ms ease, background 120ms ease;
}
.dsh-rewind-edit-chip:hover .dsh-rewind-edit-chip-remove {
  opacity: 1;
}
.dsh-rewind-edit-chip-remove:disabled {
  opacity: 0.35;
  cursor: default;
}
.dsh-rewind-edit-files {
  margin-top: 14px;
}
.dsh-rewind-edit-files > summary {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 24px;
  list-style: none;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  user-select: none;
}
.dsh-rewind-edit-files > summary::-webkit-details-marker {
  display: none;
}
.dsh-rewind-edit-files > summary > svg {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-files > summary:focus-visible {
  outline: 2px solid var(--dsw-alias-state-done-primary);
  outline-offset: 2px;
  border-radius: 6px;
}
.dsh-rewind-edit-chevron {
  display: inline-flex;
  margin-left: auto;
  color: var(--dsw-alias-label-tertiary);
  transition: transform 160ms ease;
}
.dsh-rewind-edit-files[open] .dsh-rewind-edit-chevron {
  transform: rotate(90deg);
}
.dsh-rewind-edit-breakdown {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 3px;
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
}
.dsh-rewind-edit-brk {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dsh-rewind-edit-brk i {
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
}
.dsh-rewind-edit-brk.restore i {
  background: var(--dsw-alias-state-success-primary);
}
.dsh-rewind-edit-brk.delete i {
  background: var(--dsw-alias-state-error-primary);
}
.dsh-rewind-edit-brk-sep {
  opacity: 0.5;
}
.dsh-rewind-edit-file-list {
  margin: 5px 0 0;
  padding: 0;
  list-style: none;
}
.dsh-rewind-edit-file-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 29px;
  padding: 0 2px 0 19px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-rewind-edit-file-path {
  flex: 1;
  min-width: 0;
  font-family: "Cascadia Mono", Consolas, monospace;
  font-size: 10.8px;
  letter-spacing: -0.01em;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-rewind-edit-file-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-file-tag i {
  display: inline-block;
  width: 4px;
  height: 4px;
  border-radius: 50%;
}
.dsh-rewind-edit-file-tag.restore i {
  background: var(--dsw-alias-state-success-primary);
}
.dsh-rewind-edit-file-tag.delete i {
  background: var(--dsw-alias-state-error-primary);
}
.dsh-rewind-edit-error {
  margin-top: 10px;
  padding: 7px 10px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-label-danger) 10%, transparent);
  color: var(--dsw-alias-label-danger);
  font-size: 12px;
  line-height: 18px;
}
.dsh-rewind-edit-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 15px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
}
.dsh-rewind-edit-spacer {
  flex: 1;
}
.dsh-rewind-edit-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0.01em;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-rewind-edit-switch[aria-checked='true'] {
  color: var(--dsw-alias-label-primary);
}
.dsh-rewind-edit-switch:focus-visible {
  outline: 2px solid var(--dsw-alias-state-done-primary);
  outline-offset: 2px;
  border-radius: 8px;
}
.dsh-rewind-edit-switch:disabled {
  opacity: 0.45;
  cursor: default;
}
.dsh-rewind-edit-track {
  position: relative;
  flex: none;
  width: 28px;
  height: 16px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent);
  transition: background 160ms ease;
}
.dsh-rewind-edit-track::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsw-static-neutral-bluish-00, #fff);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  transition: transform 160ms ease;
}
.dsh-rewind-edit-switch[aria-checked='true'] .dsh-rewind-edit-track {
  background: var(--dsw-alias-state-done-primary);
}
.dsh-rewind-edit-switch[aria-checked='true'] .dsh-rewind-edit-track::after {
  transform: translateX(12px);
}
.dsh-rewind-edit-kbd {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-right: 3px;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-kbd kbd {
  font: inherit;
  line-height: 16px;
  padding: 1px 5px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
  border: 1px solid var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-tertiary);
}
.dsh-rewind-edit-send.dsh-rewind-popover-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  box-shadow: 0 3px 8px -2px rgba(0, 0, 0, 0.35);
  cursor: pointer;
  transition: background 130ms ease, opacity 130ms ease;
}
.dsh-rewind-edit-send.dsh-rewind-popover-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-hover);
}
.dsh-rewind-edit-send.dsh-rewind-popover-primary:disabled {
  opacity: 0.55;
  cursor: default;
}
.dsh-rewind-edit-send.dsh-rewind-popover-primary:focus-visible {
  outline: 2px solid var(--dsw-alias-state-done-primary);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-rewind-edit-track,
  .dsh-rewind-edit-track::after,
  .dsh-rewind-edit-chevron,
  .dsh-rewind-edit-plus,
  .dsh-rewind-edit-close,
  .dsh-rewind-edit-chip-remove,
  .dsh-rewind-edit-send.dsh-rewind-popover-primary {
    transition: none;
  }
}
`
