/**
 * The rewind mode-selection popover (plain DOM, no React). Step two of the
 * `/rewind` text flow: the target is already fixed (the picked message); the
 * popover offers the two modes. Choosing "both" fetches the impact list over
 * the v1 contract preview route and shows it before confirming.
 *
 * The modes step keeps ONE shape while the background probe resolves: the
 * "conversation and files" entry stays mounted and only its hint and disabled
 * flag change, so the panel never resizes (the old note-box swap flashed).
 *
 * Keyboard: ↑/↓ move focus across the step's ACTION buttons only (the two
 * modes, or the confirm button on the impact step), Enter activates the
 * focused button (native), Esc is the keyboard twin of the ghost back button
 * (impact step) and of cancel (modes step); the ghosts are never in the arrow
 * cycle. The listener runs in the document capture phase so the keys are
 * stolen from the composer while the popover is open.
 *
 * @module dsh-rewind/client/popover
 */

import type { SessionFace } from '@deepseek-ai/dsh-api-session-controller/client'
import type { PreviewCall, PreviewOutcome, RewindTarget } from './host-api.ts'
import { imageRefsOf, type ImageBlockLike, type MessageImageRef } from './hidden.ts'
import { availabilityKey, contractErrorKey } from './errors.ts'
import type { RewindKey } from './locales.ts'
import { rewindLog } from './log.ts'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

export interface PopoverOptions {
  readonly session: SessionFace
  /** The target message: its log seq, or its durable message id. */
  readonly target?: RewindTarget
  readonly preview: string
  /** The element the popover is positioned against (outside-click ignore target). */
  readonly anchor: HTMLElement
  /** Preferred side of the anchor; defaults to above. */
  readonly placement?: 'above' | 'below'
  readonly t: Translate
  /**
   * Execute one rewind in the given mode. The popover closes itself first;
   * the callback owns the preview/commit + composer-refill lifecycle (see
   * runRewindAndFill in rewind-flow.ts).
   */
  readonly onRewind?: (mode: 'conversation' | 'both') => void
  /** Live file-checkpointing policy, for the incomplete-restore note. */
  readonly checkpointingEnabled?: boolean
  /** Preview transport for this popover; defaults to the unavailable channel. */
  readonly previewCall?: PreviewCall
  /** Return the keyboard to this session's composer when the popover closes. */
  readonly focusComposer?: (sessionId: string) => void
  /** Pending variant: retract a pre-sent steering message (single-confirm flow). */
  readonly retract?: { readonly itemId: string; readonly text: string | null }
  /** Pending variant: executed after the retract confirm closes the popover. */
  readonly onRetract?: () => void
}

/*
 * The live popover's state. One popover exists at a time; closePopover clears
 * every reference, so an unload cannot retain an element, a session id or a
 * composer callback.
 */

/** The single live popover element, or null when closed. */
let popoverEl: HTMLElement | null = null

/** The trigger of the live popover, so its `aria-expanded` can be cleared. */
let popoverAnchor: HTMLElement | null = null

let disposeOutside: (() => void) | null = null

/** The session whose popover currently holds the keyboard, or null. */
let liveSessionId: string | null = null

/** The live popover's composer focus callback; cleared with the popover. */
let liveComposerFocus: ((sessionId: string) => void) | null = null

/** Announce that `anchor` now owns the popover. */
function markOpen(anchor: HTMLElement): void {
  popoverAnchor = anchor
  anchor.setAttribute('aria-expanded', 'true')
}

/** Clear the trigger's expanded state; safe when nothing is open. */
function markClosed(): void {
  popoverAnchor?.setAttribute('aria-expanded', 'false')
  popoverAnchor = null
}

/** Close the current popover, if any, handing the keyboard back to its composer. */
export function closePopover(): void {
  if (popoverEl !== null) {
    popoverEl.remove()
    popoverEl = null
  }
  if (disposeOutside !== null) {
    disposeOutside()
    disposeOutside = null
  }
  markClosed()
  const sessionId = liveSessionId
  liveSessionId = null
  const focus = liveComposerFocus
  liveComposerFocus = null
  if (sessionId !== null) {
    try {
      focus?.(sessionId)
    } catch {
      // Focus is presentation; the popover is already gone.
    }
  }
}

/** The preview transport when the caller supplies none. */
const UNAVAILABLE: PreviewCall = () =>
  Promise.resolve({ kind: 'error', code: 'internal', message: 'contract preview is unavailable' })

/** Element factory helpers (kept local so no framework is involved). */
function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** One mode entry, with its hint exposed so the modes step can update in place. */
interface ModeOption {
  readonly button: HTMLButtonElement
  readonly hint: HTMLElement
}

function modeOption(label: string, hint: string, onClick: () => void): ModeOption {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = CLASS.popoverOption
  const labelEl = el('span', CLASS.popoverOptionLabel, label)
  const hintEl = el('span', CLASS.popoverOptionHint, hint)
  button.append(labelEl, hintEl)
  button.addEventListener('click', onClick)
  return { button, hint: hintEl }
}

/**
 * The enabled, focusable buttons of the current popover step, in DOM order.
 * The ghost back button is deliberately excluded: it is Esc-only (never in
 * the ↑/↓ cycle).
 */
function focusableButtons(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button'))
    .filter(button => !button.disabled && !button.classList.contains(CLASS.popoverGhost))
}

/** Focus the first enabled button of the current step (no-op when none). */
function focusFirst(root: HTMLElement): void {
  focusableButtons(root)[0]?.focus()
}

/** Move focus across the step's buttons, wrapping around at the ends. */
function moveFocus(root: HTMLElement, dir: 1 | -1): void {
  const buttons = focusableButtons(root)
  if (buttons.length === 0) return
  const active = document.activeElement
  const index = active instanceof HTMLButtonElement ? buttons.indexOf(active) : -1
  const next = index === -1 ? (dir === 1 ? 0 : buttons.length - 1) : (index + dir + buttons.length) % buttons.length
  buttons[next]?.focus()
}

/**
 * Consume an ↑/↓ press as one focus step; both popover variants share it.
 * @returns whether the key was the focus cycle's.
 */
function moveFocusByKey(root: HTMLElement, event: KeyboardEvent): boolean {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return false
  event.preventDefault()
  event.stopPropagation()
  moveFocus(root, event.key === 'ArrowDown' ? 1 : -1)
  return true
}

/** The narrowed popover identity (guarded before the mode flow). */
interface DurablePopoverOptions {
  readonly session: SessionFace
  readonly target: RewindTarget
  readonly anchor: HTMLElement
  readonly t: Translate
  readonly onRewind: (mode: 'conversation' | 'both') => void
  readonly checkpointingEnabled: boolean
  readonly previewCall: PreviewCall
}

/**
 * Render the impact step: show the impact outcome, then confirm/back.
 * Reuses the outcome already fetched when the popover opened — running the
 * probe again here would repeat the disk comparison.
 */
function renderImpactStep(root: HTMLElement, opts: DurablePopoverOptions, back: () => void, recheck: () => void, cached?: PreviewOutcome): void {
  const { session, target, t } = opts
  const impact = el('div', CLASS.popoverImpact, t('popover.impact.loading'))
  const actions = el('div', CLASS.popoverActions)
  const backButton = document.createElement('button')
  backButton.type = 'button'
  backButton.className = CLASS.popoverGhost
  backButton.textContent = t('popover.back')
  backButton.addEventListener('click', back)
  actions.append(backButton)

  const confirm = document.createElement('button')
  confirm.type = 'button'
  confirm.className = CLASS.popoverPrimary
  confirm.textContent = t('popover.confirm')
  confirm.disabled = true
  actions.append(confirm)
  root.replaceChildren(impact, actions)
  focusFirst(root)
  recheck()

  void (async () => {
    const outcome = cached ?? await opts.previewCall(session.sessionId, target)
    if (outcome === null) {
      impact.textContent = t('popover.impact.failed', { message: t('popover.check.timeout') })
      return
    }
    if (outcome.kind === 'error') {
      impact.textContent = t('popover.impact.failed', { message: t(contractErrorKey(outcome.code)) })
      return
    }
    const files = outcome.value.files
    if (!files.available) {
      impact.textContent = t('popover.impact.failed', { message: t(availabilityKey(files.reason)) })
      return
    }
    const restores = files.changes.filter(file => file.action === 'restore').map(file => file.path)
    const deletes = files.changes.filter(file => file.action === 'delete').map(file => file.path)
    if (restores.length === 0 && deletes.length === 0) {
      impact.textContent = t('popover.impact.none')
    } else {
      const lines = [
        ...restores.map(path => t('popover.impact.restore', { path })),
        ...deletes.map(path => t('popover.impact.delete', { path })),
      ]
      if (!opts.checkpointingEnabled) {
        const list = document.createElement('div')
        list.textContent = lines.join('\n')
        impact.replaceChildren(list, el('div', CLASS.popoverNote, t('popover.backupDisabled')))
      } else {
        impact.textContent = lines.join('\n')
      }
    }
    confirm.disabled = false
    // The confirm is the step's only action; focus it as it becomes enabled
    // so a direct Enter confirms (native button activation).
    confirm.focus()
    confirm.addEventListener('click', () => {
      closePopover()
      opts.onRewind('both')
    })
  })().catch((error: unknown) => {
    // The step still has to settle, but an unexpected fault is the only trace a
    // report can carry — never swallow it.
    rewindLog.error('preview', `impact step failed for ${target}`, error)
    impact.textContent = t('popover.impact.failed', { message: t('error.internal') })
  }).finally(() => { recheck() })
}

/**
 * One mounted popover shell: append, CSS-anchor placement, outside-click close,
 * and the capture-phase ↑/↓/Esc keys (Esc is delegated to the caller's handler
 * so the mode flow keeps its step-aware back/cancel behavior).
 */
interface PopoverShell {
  /** Re-run the script placement after a content render. */
  readonly recheck: () => void
  /** Remove the popover and its listeners (closePopover also does this). */
  readonly dispose: () => void
}

/**
 * Mount the popover chrome around `root`.
 *
 * Placement is a script measurement of the trigger and the panel: the shell
 * picks the preferred side once and follows the trigger on scroll and resize,
 * keeping the panel's horizontal edge inside the window. The shell also owns
 * dismissal.
 */
function mountShell(root: HTMLElement, anchor: HTMLElement, onKeyDown: (event: KeyboardEvent) => void, placement: 'above' | 'below' = 'above'): PopoverShell {
  const margin = 12
  const gap = 4
  const preferBelow = placement === 'below'
  /** The side picked on open; scrolling must not flip the panel across the trigger. */
  let side: 'above' | 'below' | null = null

  /** Place the panel on the chosen side, keeping its horizontal edge in the window. */
  const position = (): void => {
    if (!root.isConnected) return
    if (!anchor.isConnected) {
      if (popoverEl === root) closePopover()
      return
    }
    const trigger = anchor.getBoundingClientRect()
    const height = root.offsetHeight
    const width = root.offsetWidth
    if (side === null) {
      const fitsBelow = trigger.bottom + gap + height <= window.innerHeight
      const fitsAbove = trigger.top - gap - height >= 0
      side = preferBelow
        ? (fitsBelow || !fitsAbove ? 'below' : 'above')
        : (fitsAbove || !fitsBelow ? 'above' : 'below')
    }
    const top = side === 'below' ? trigger.bottom + gap : trigger.top - gap - height
    const maxLeft = Math.max(margin, window.innerWidth - margin - width)
    root.style.top = `${Math.round(top)}px`
    root.style.left = `${Math.round(Math.min(Math.max(trigger.left, margin), maxLeft))}px`
  }

  let frame = 0
  /** Coalesce scroll/resize/observer bursts into one position write per frame. */
  const schedule = (): void => {
    if (typeof requestAnimationFrame !== 'function') {
      position()
      return
    }
    if (frame !== 0) return
    frame = requestAnimationFrame(() => {
      frame = 0
      position()
    })
  }
  /** The panel's own list scrolls on its own; only page movement moves the trigger. */
  const onScroll = (event: Event): void => {
    if (event.target instanceof Node && root.contains(event.target)) return
    schedule()
  }

  const onPointerDown = (event: PointerEvent): void => {
    const target = event.target as Node | null
    if (root.contains(target) || anchor.contains(target)) return
    closePopover()
  }
  // Capture phase on document: fires before the harness's React handlers, so
  // ↑/↓/Esc are stolen from the composer while the popover is open (ArrowUp
  // is input-history recall). Enter needs no handling: a focused button
  // activates natively.
  const deferred = setTimeout(() => {
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
  }, 0)

  document.body.append(root)
  position()
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { schedule() })
  observer?.observe(root)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', schedule)

  const dispose = (): void => {
    clearTimeout(deferred)
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', schedule)
    observer?.disconnect()
    if (frame !== 0) cancelAnimationFrame(frame)
  }
  return { recheck: position, dispose }
}

/**
 * Open the pending-retract popover: a single-confirm dialog for one pre-sent
 * steering message. No mode selection and no impact preview — the message has
 * never been processed, so there are no files to restore and nothing to choose.
 * Confirm closes the popover and hands off to `onRetract` (the queue removal +
 * composer refill in retract.ts).
 */
function openRetractPopover(opts: PopoverOptions): void {
  const { preview, anchor, t, retract, onRetract } = opts
  if (retract === undefined || onRetract === undefined) return
  markOpen(anchor)

  const root = el('div', CLASS.popover)
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('popover.retract.title'))

  const onKeyDown = (event: KeyboardEvent): void => {
    if (moveFocusByKey(root, event)) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closePopover()
    }
  }

  const previewText = preview.length > 0 ? preview : t('popover.noText')
  const actions = el('div', CLASS.popoverActions)
  const confirm = document.createElement('button')
  confirm.type = 'button'
  confirm.className = CLASS.popoverPrimary
  confirm.textContent = t('popover.confirm')
  confirm.addEventListener('click', () => {
    closePopover()
    onRetract()
  })
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = CLASS.popoverGhost
  cancel.textContent = t('popover.cancel')
  cancel.addEventListener('click', closePopover)
  actions.append(confirm, cancel)
  root.replaceChildren(
    el('div', CLASS.popoverTitle, t('popover.retract.title')),
    el('div', CLASS.popoverTarget, t('popover.retract.target', { preview: previewText })),
    el('div', CLASS.popoverImpact, t('popover.retract.hint')),
    actions,
  )

  const shell = mountShell(root, anchor, onKeyDown, opts.placement ?? 'above')
  popoverEl = root
  disposeOutside = shell.dispose
  focusFirst(root)
}

/** Open the mode-selection popover anchored near the given anchor. */
export function openPopover(opts: PopoverOptions): void {
  closePopover()
  // Pending retract variant: a single-confirm dialog, no rewind modes.
  if (opts.retract !== undefined) {
    if (opts.onRetract === undefined) return
    liveSessionId = opts.session.sessionId
    liveComposerFocus = opts.focusComposer ?? null
    openRetractPopover(opts)
    return
  }
  const { session, target, preview, anchor, t } = opts
  const onRewind = opts.onRewind
  if (target === undefined || onRewind === undefined) return
  liveSessionId = opts.session.sessionId
  liveComposerFocus = opts.focusComposer ?? null
  markOpen(anchor)
  const durableOpts: DurablePopoverOptions = {
    session,
    target,
    anchor,
    t,
    onRewind,
    checkpointingEnabled: opts.checkpointingEnabled !== false,
    previewCall: opts.previewCall ?? UNAVAILABLE,
  }

  const root = el('div', CLASS.popover)
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('popover.title'))

  /** The both entry's hint and enablement; the background probe settles it. */
  let bothEntry: { hint: string; enabled: boolean } = { hint: t('popover.checking'), enabled: false }
  /** Impact outcome fetched at open; reused by the both-step. */
  let impactOutcome: PreviewOutcome = null

  /** Current step: Esc acts as cancel on the modes step, as back on impact. */
  let step: 'modes' | 'impact' = 'modes'
  /** The panel's target line: the caller's text, or the withdrawal once preview answers. */
  let targetText = preview
  /** Close if the anchor left the document; assigned once the shell mounts. */
  let recheck = (): void => {}
  /** The mounted modes rows a settle rewrites in place (stale once on the impact step). */
  let modes: { readonly target: HTMLElement; readonly both: ModeOption } | null = null

  /** Write the current target text and probe state into the mounted modes rows. */
  const paintModes = (): void => {
    if (modes === null) return
    modes.target.textContent = targetText.length > 0 ? targetText : t('popover.noText')
    modes.both.hint.textContent = bothEntry.hint
    modes.both.button.disabled = !bothEntry.enabled
  }

  const renderModes = (): void => {
    step = 'modes'
    const target = el('div', CLASS.popoverTarget)
    const chat = modeOption(t('popover.chat'), t('popover.chat.hint'), () => {
      closePopover()
      durableOpts.onRewind('conversation')
    })
    // The both entry carries the probe state and is never removed.
    const both = modeOption(t('popover.both'), '', renderImpact)
    both.hint.classList.add(CLASS.popoverOptionStatus)
    modes = { target, both }
    paintModes()
    root.replaceChildren(
      el('div', CLASS.popoverTitle, t('popover.title')),
      target,
      chat.button,
      both.button,
    )
    focusFirst(root)
    recheck()
  }

  /** Move to the impact step (its back/Esc returns to the modes step). */
  const renderImpact = (): void => {
    step = 'impact'
    renderImpactStep(root, durableOpts, renderModes, recheck, impactOutcome)
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (moveFocusByKey(root, event)) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      // Esc is the keyboard twin of the step's ghost button: cancel on the
      // modes step, back on the impact step.
      if (step === 'impact') renderModes()
      else closePopover()
    }
  }

  renderModes()
  const shell = mountShell(root, anchor, onKeyDown, opts.placement ?? 'above')
  recheck = shell.recheck
  popoverEl = root
  disposeOutside = shell.dispose
  // renderModes ran detached, so focus the first action now that it can hold it.
  focusFirst(root)

  // Resolve "both" availability up front: every settled probe lands in
  // paintModes, so the DOM never changes and the row never stays on "checking…".
  void (async () => {
    const outcome = await durableOpts.previewCall(session.sessionId, target)
    impactOutcome = outcome
    if (outcome?.kind === 'success') {
      // The public button face may not know the target text; preview does.
      if (targetText === '') targetText = outcome.value.withdraw.text
      const files = outcome.value.files
      if (!files.available) {
        // Per-target ("no snapshot for this message"), never the current setting.
        bothEntry = { hint: t(availabilityKey(files.reason)), enabled: false }
      } else {
        const changed = files.changes.length > 0
        bothEntry = { hint: t(changed ? 'popover.both.hint' : 'popover.noChanges'), enabled: changed }
      }
    } else {
      bothEntry = {
        hint: outcome?.kind === 'error' ? t(contractErrorKey(outcome.code)) : t('popover.check.timeout'),
        enabled: false,
      }
    }
    paintModes()
  })().catch((error: unknown) => {
    // An unexpected fault must settle the step AND leave a console trace.
    rewindLog.error('preview', 'mode probe failed', error)
    bothEntry = { hint: t('error.internal'), enabled: false }
    paintModes()
  })
}


/* ---- Edit-and-resend dialog (fork addition) ----
   Composed like the chat composer: one filled well, a quiet information line,
   removable attachment thumbnails, the optional file rollback switch and a
   round send. The dialog stays mounted while the host works: a send is an
   authoring act, so a refusal (busy, changed head, contract error) must never
   discard the text or the images the user produced. */

/** One submit of the edit dialog. */
export interface EditSubmission {
  readonly text: string
  readonly withFiles: boolean
  /** Kept original images (read into Files) plus newly pasted or dropped images. */
  readonly images: readonly File[]
  /** Original refs whose bytes could not be read locally; restored through the host on send. */
  readonly fallbackRefs: readonly MessageImageRef[]
}

/** Outcome of one edit send; `code` carries a stable contract failure. */
export interface EditResult {
  readonly ok: boolean
  readonly code?: string
}

/** Options for the edit-and-resend dialog. */
export interface EditPopoverOptions {
  readonly session: SessionFace
  /** The target message: its log seq, or its durable message id. */
  readonly target: RewindTarget
  /** The message text the textarea opens with. */
  readonly preview: string
  /** The target message time, epoch ms, when the caller knows it. */
  readonly time?: number
  /** The pencil button the dialog is positioned against. */
  readonly anchor: HTMLElement
  /** Preferred side of the anchor; defaults to below. */
  readonly placement?: 'above' | 'below'
  readonly t: Translate
  /** Preview transport (v1 contract): file impact, attachments and withdrawn text. */
  readonly previewCall: PreviewCall
  /** Number of messages after the target that the send will withdraw (0 hides the line). */
  readonly withdrawnMessages?: number
  /** Return the keyboard to this session's composer when the dialog closes. */
  readonly focusComposer?: (sessionId: string) => void
  /**
   * Withdraw from `target` and send the edited text/images (restoring files too
   * when `withFiles`). Resolves `{ ok: true }` once the edit went out; any other
   * outcome keeps the dialog open with text and images intact.
   */
  readonly onEdit: (submission: EditSubmission) => Promise<EditResult>
}

/**
 * The harness's image intake whitelist, mirrored from the composer's intake
 * map: only these types are accepted by the upload the dialog's attachments go
 * through, so everything else is ignored before it can fail inside the host.
 */
const EDIT_IMAGE_TYPES: ReadonlySet<string> = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

const EDIT_MEDIA_EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/** The send glyph: an up arrow, the composition every chat composer already taught. */
const SEND_GLYPH = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">'
  + '<path d="M7 11V3.4M3.4 6.9 7 3.3l3.6 3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>'

/** The circular add-image button's plus glyph. */
const PLUS_GLYPH = '<svg width="15" height="15" viewBox="0 0 14 14" fill="none" aria-hidden="true">'
  + '<path d="M7 2.6v8.8M2.6 7h8.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>'

/** The row chevron; rotated by CSS while the details element is open. */
const CHEVRON_GLYPH = '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">'
  + '<path d="M4.6 2.9 7.8 6l-3.2 3.1" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" /></svg>'

/** The header mark: the same pencil the row action wears, at tile size. */
const MARK_GLYPH = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">'
  + '<path d="M9.6 3.1 12.9 6.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />'
  + '<path d="M3 13.1v-2.7l7.3-7.3a1.55 1.55 0 0 1 2.2 0l.4.4a1.55 1.55 0 0 1 0 2.2L5.6 13.1H3z" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" /></svg>'

/** The notice glyph for the one line that explains what the action does. */
const INFO_GLYPH = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">'
  + '<circle cx="6" cy="6" r="4.6" stroke="currentColor" stroke-width="1.2" />'
  + '<path d="M6 5.4v2.7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />'
  + '<circle cx="6" cy="3.7" r="0.65" fill="currentColor" /></svg>'

/** The file glyph for the impact row. */
const FILE_GLYPH = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">'
  + '<path d="M3 1.8h3.6L9 4.2v6H3z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />'
  + '<path d="M6.4 1.9v2.4h2.4" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" /></svg>'

/** The close glyph (the dialog owns its own chrome; the row already says where). */
const CLOSE_GLYPH = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">'
  + '<path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>'

/** Greedy autosize between the panel's two height bounds. */
function autosizeEdit(input: HTMLTextAreaElement): void {
  input.style.height = 'auto'
  input.style.height = `${Math.min(260, Math.max(64, input.scrollHeight))}px`
}

interface EditAttachment {
  /** The File handed to the host intake; null for an original whose bytes could not be read. */
  readonly file: File | null
  /** The durable reference, present for original images only. */
  readonly ref?: MessageImageRef
  readonly url: string
  readonly name: string
}

/**
 * Open the edit-and-resend dialog: one textarea holding the target message, its
 * original images as removable thumbnails (new pasted/dropped images join the
 * same rail), the optional file rollback switch and a primary that withdraws
 * every later turn and sends the edited content.
 */
export function openEditPopover(opts: EditPopoverOptions): void {
  closePopover()
  const { session, target, anchor, t, preview } = opts
  markOpen(anchor)
  popoverEl = null
  liveSessionId = session.sessionId
  liveComposerFocus = opts.focusComposer ?? null

  const root = el('div', `${CLASS.popover} ${CLASS.edit}`)
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('edit.title'))

  const header = el('div', CLASS.editHeader)
  const close = document.createElement('button')
  close.type = 'button'
  close.className = CLASS.editClose
  close.setAttribute('aria-label', t('popover.cancel'))
  close.innerHTML = CLOSE_GLYPH
  close.addEventListener('click', () => closePopover())
  const mark = el('span', CLASS.editMark)
  mark.innerHTML = MARK_GLYPH
  header.append(mark, el('div', CLASS.popoverTitle, t('edit.title')))
  if (typeof opts.time === 'number') {
    const clock = new Date(opts.time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    header.append(el('span', CLASS.editTime, clock))
  }
  header.append(close)

  const hint = el('div', CLASS.editNote)
  hint.innerHTML = INFO_GLYPH
  hint.append(el('span', '', t('edit.hint')))

  // Withdrawal impact: "N messages after this one will also be withdrawn".
  const impactLine = el('div', CLASS.editNote)
  impactLine.hidden = true
  if ((opts.withdrawnMessages ?? 0) > 0) {
    impactLine.textContent = t('edit.impact.messages', { count: opts.withdrawnMessages })
    impactLine.hidden = false
  }

  // The card is the composer surface: the text sits directly on it, no second
  // filled box. Under the text rides the Nocturne toolbar: a round plus button
  // with its label, and the quiet paste/drop hint on the far right.
  const input = document.createElement('textarea')
  input.className = CLASS.editInput
  input.value = preview
  input.rows = 3
  input.spellcheck = false
  input.setAttribute('aria-label', t('edit.title'))
  input.addEventListener('input', () => autosizeEdit(input))

  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = [...EDIT_IMAGE_TYPES].join(',')
  picker.multiple = true
  picker.hidden = true
  picker.addEventListener('change', () => {
    if (picker.files !== null && picker.files.length > 0) addImages([...picker.files])
    picker.value = ''
  })

  const tools = el('div', CLASS.editTools)
  const addButton = document.createElement('button')
  addButton.type = 'button'
  addButton.className = CLASS.editAddButton
  addButton.setAttribute('aria-label', t('edit.attach.add'))
  const plus = el('span', CLASS.editPlus)
  plus.innerHTML = PLUS_GLYPH
  addButton.append(plus, el('span', CLASS.editAddLabel, t('edit.attach.add')))
  addButton.addEventListener('click', () => { picker.click() })
  tools.append(addButton, el('span', CLASS.editTip, t('edit.attach.hint')))

  // Attachments: original images of the edited message plus anything pasted,
  // dropped or picked, all removable. The rail only exists when there is at
  // least one thumbnail. Object URLs are revoked on removal and on close.
  const attachments: EditAttachment[] = []
  const attach = el('div', CLASS.editAttach)
  attach.hidden = true

  const makeObjectUrl = (file: File): string => {
    try {
      return typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
    } catch {
      return ''
    }
  }

  const renderAttach = (): void => {
    if (attachments.length === 0) {
      attach.replaceChildren()
      attach.hidden = true
      return
    }
    attach.hidden = false
    attach.replaceChildren(...attachments.map((item, index) => {
      const chip = el('div', CLASS.editChip)
      chip.title = item.name
      if (item.url !== '') {
        const thumb = document.createElement('img')
        thumb.className = CLASS.editChipThumb
        thumb.src = item.url
        thumb.alt = item.name
        chip.append(thumb)
      } else if (item.file === null) {
        // An original whose bytes could not be read locally still travels: the
        // host restores it from its durable reference on send.
        chip.append(el('span', CLASS.editChipPlaceholder, 'IMG'))
      }
      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = CLASS.editChipRemove
      remove.setAttribute('aria-label', t('edit.attach.remove'))
      remove.title = item.name
      remove.innerHTML = CLOSE_GLYPH
      remove.addEventListener('click', () => {
        if (item.url !== '') {
          try { URL.revokeObjectURL(item.url) } catch { /* already revoked */ }
        }
        attachments.splice(index, 1)
        renderAttach()
      })
      chip.append(remove)
      return chip
    }))
  }

  /** Admit new image files; anything outside the host's intake is ignored. */
  const addImages = (picked: Iterable<File>): void => {
    if (sending) return
    let added = 0
    for (const file of picked) {
      if (!EDIT_IMAGE_TYPES.has(file.type)) continue
      attachments.push({ file, url: makeObjectUrl(file), name: file.name })
      added += 1
    }
    if (added > 0) {
      error.hidden = true
      renderAttach()
    }
  }

  input.addEventListener('paste', (event: ClipboardEvent) => {
    const clipboard = event.clipboardData
    if (clipboard === null) return
    const picked = [...clipboard.files].filter(file => EDIT_IMAGE_TYPES.has(file.type))
    if (picked.length === 0) return
    // Keep the image binary out of the textarea: a screenshot often carries a
    // text/plain flavour too, which would otherwise paste as a file name.
    event.preventDefault()
    addImages(picked)
  })

  // File restore: a small switch beside its label, the way a composer's tool
  // rail carries a toggle. It only appears once the preview reports something
  // restorable.
  let withFiles = false
  const fileSwitch = document.createElement('button')
  fileSwitch.type = 'button'
  fileSwitch.className = CLASS.editSwitch
  fileSwitch.setAttribute('role', 'switch')
  fileSwitch.setAttribute('aria-checked', 'false')
  fileSwitch.setAttribute('aria-label', t('edit.files.toggle'))
  fileSwitch.hidden = true
  const fileSwitchLabel = el('span', CLASS.editSwitchLabel, t('edit.scope.both'))
  fileSwitch.append(el('span', CLASS.editTrack), fileSwitchLabel)
  fileSwitch.addEventListener('click', () => {
    withFiles = !withFiles
    fileSwitch.setAttribute('aria-checked', String(withFiles))
  })

  const files = document.createElement('details')
  files.className = CLASS.editFiles
  const filesSummary = document.createElement('summary')
  filesSummary.innerHTML = FILE_GLYPH
  const filesSummaryText = el('span', CLASS.editFilesSummaryText, t('edit.files.loading'))
  const breakdown = el('span', CLASS.editBreakdown)
  breakdown.hidden = true
  const chevron = el('span', CLASS.editChevron)
  chevron.innerHTML = CHEVRON_GLYPH
  filesSummary.append(filesSummaryText, breakdown, chevron)
  files.append(filesSummary)
  const fileList = document.createElement('ul')
  fileList.className = CLASS.editFileList

  const error = el('div', CLASS.editError)
  error.hidden = true

  const bar = el('div', CLASS.editBar)
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = CLASS.popoverGhost
  cancel.textContent = t('popover.cancel')
  cancel.addEventListener('click', () => closePopover())
  const submit = document.createElement('button')
  submit.type = 'button'
  submit.className = `${CLASS.popoverPrimary} ${CLASS.editSend}`
  submit.setAttribute('aria-label', t('edit.submit'))
  submit.setAttribute('title', t('edit.submit'))
  submit.innerHTML = SEND_GLYPH
  // Two capped keys instead of one grey string, the official-shortcut look.
  const chord = el('span', CLASS.editKbd)
  for (const key of /Mac|iPhone|iPad/.test(navigator.platform) ? ['⌘', '⏎'] : ['Ctrl', '⏎']) {
    const cap = document.createElement('kbd')
    cap.textContent = key
    chord.append(cap)
  }
  chord.setAttribute('aria-hidden', 'true')
  bar.append(fileSwitch, el('div', CLASS.editSpacer), chord, cancel, submit)

  // Dropping image files anywhere on the panel feeds the same intake as a
  // paste; the field highlights while the drag carries files. Non-file drags
  // (text, selections) keep their native behaviour.
  root.addEventListener('dragover', (event: DragEvent) => {
    const transfer = event.dataTransfer
    if (transfer === null || ![...transfer.types].includes('Files')) return
    event.preventDefault()
    transfer.dropEffect = 'copy'
    root.classList.add(CLASS.editDropping)
  })
  root.addEventListener('dragleave', (event: DragEvent) => {
    const next = event.relatedTarget
    if (next instanceof Node && root.contains(next)) return
    root.classList.remove(CLASS.editDropping)
  })
  root.addEventListener('drop', (event: DragEvent) => {
    root.classList.remove(CLASS.editDropping)
    const transfer = event.dataTransfer
    if (transfer === null || transfer.files.length === 0) return
    // Never let the browser navigate to the dropped file, even when none of
    // the dropped files is an image the host accepts.
    event.preventDefault()
    addImages(transfer.files)
  })

  root.append(header, hint, impactLine, input, tools, attach, files, error, bar, picker)

  /** Lock or unlock the dialog while one submit is in flight. */
  let sending = false
  const busy = (sendingNow: boolean): void => {
    input.readOnly = sendingNow
    close.disabled = sendingNow
    cancel.disabled = sendingNow
    fileSwitch.disabled = sendingNow
    addButton.disabled = sendingNow
    submit.disabled = sendingNow
    for (const remove of attach.querySelectorAll<HTMLButtonElement>('.' + CLASS.editChipRemove)) remove.disabled = sendingNow
    submit.setAttribute('aria-busy', String(sendingNow))
    submit.setAttribute('aria-label', sendingNow ? t('edit.sending') : t('edit.submit'))
  }

  /** Surface one refusal above the footer without closing the dialog. */
  const refuse = (text: string): void => {
    error.textContent = text
    error.hidden = false
  }

  const doSubmit = (): void => {
    if (sending) return
    const text = input.value.trim()
    if (text === '') {
      refuse(t('edit.empty'))
      input.focus()
      return
    }
    error.hidden = true
    sending = true
    busy(true)
    const images = attachments.flatMap(item => item.file === null ? [] : [item.file])
    const fallbackRefs = attachments.flatMap(item => item.file === null && item.ref !== undefined ? [item.ref] : [])
    void opts.onEdit({ text, withFiles, images, fallbackRefs }).then(result => {
      if (result.ok) {
        closePopover()
        return
      }
      sending = false
      busy(false)
      refuse(result.code === 'changed' || result.code === 'head-changed' ? t('edit.conflict.changed') : t('edit.sendFailed'))
    }).catch(() => {
      sending = false
      busy(false)
      refuse(t('edit.sendFailed'))
    })
  }
  submit.addEventListener('click', doSubmit)

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closePopover()
      return
    }
    // Enter is a newline here; the send chord is the dialog's own accelerator.
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      doSubmit()
    }
  }

  const shell = mountShell(root, anchor, onKeyDown, opts.placement ?? 'below')
  popoverEl = root
  // Every dismissal (Esc, outside click, cancel, a successful send) funnels
  // through closePopover, which calls this: hand back the shell and release the
  // thumbnails' object URLs with it.
  disposeOutside = () => {
    shell.dispose()
    for (const item of attachments) {
      if (item.url !== '') {
        try { URL.revokeObjectURL(item.url) } catch { /* already revoked */ }
      }
    }
    attachments.length = 0
  }
  input.focus()
  input.setSelectionRange(input.value.length, input.value.length)
  autosizeEdit(input)

  // Resolve the v1 preview: file impact + the target's original images.
  void (async () => {
    const outcome = await opts.previewCall(session.sessionId, target)
    if (!root.isConnected) return
    if (outcome === null) {
      filesSummaryText.textContent = t('edit.files.failed', { message: 'preview request timed out' })
      return
    }
    if (outcome.kind === 'error') {
      filesSummaryText.textContent = t('edit.files.failed', { message: outcome.message })
      return
    }
    const value = outcome.value
    // Seed the text from the host's withdrawn text when the caller had none.
    if (input.value.trim() === '' && value.withdraw.text !== '') {
      input.value = value.withdraw.text
      autosizeEdit(input)
    }
    if (opts.withdrawnMessages === undefined && value.headSeq > 0) {
      impactLine.hidden = true
    }
    // Original images of the target become removable thumbnails; unreadable
    // but complete refs still travel through the host fallback on send.
    const refs = imageRefsOf(value.withdraw.attachments as readonly ImageBlockLike[])
    for (const [index, ref] of refs.entries()) {
      const extension = EDIT_MEDIA_EXTENSION[ref.mediaType]
      let file: File | null = null
      if (extension !== undefined && typeof ref.bytes === 'number' && typeof ref.width === 'number' && typeof ref.height === 'number') {
        try {
          const read = await session.readAttachment(ref as never)
          if (read.ok) {
            const bytes = read.value.data as Uint8Array<ArrayBuffer>
            file = new File([bytes], ref.name ?? `image-${index + 1}.${extension}`, { type: ref.mediaType })
          }
        } catch (cause) {
          rewindLog.warn('edit', `original image ${ref.attachmentId} could not be previewed`, cause)
        }
      }
      if (!root.isConnected) return
      attachments.push({ file, ref, url: file === null ? '' : makeObjectUrl(file), name: ref.name ?? `image-${index + 1}` })
      renderAttach()
    }
    // File impact from the same preview.
    const changes = value.files.available ? value.files.changes : []
    if (changes.length === 0) {
      filesSummaryText.textContent = t('edit.files.none')
      return
    }
    filesSummaryText.textContent = t('edit.files.count', { count: changes.length })
    // The breakdown rides next to the count as quiet dotted text; the same
    // numbers are not repeated on the footer switch.
    const restoreCount = changes.filter(change => change.action === 'restore').length
    const deleteCount = changes.length - restoreCount
    const part = (kind: 'restore' | 'delete', label: string): HTMLElement => {
      const item = document.createElement('span')
      item.className = `${CLASS.editBrk} ${kind}`
      item.append(document.createElement('i'), document.createTextNode(label))
      return item
    }
    const parts: HTMLElement[] = []
    if (restoreCount > 0) parts.push(part('restore', `${t('edit.tag.restore')} ${restoreCount}`))
    if (deleteCount > 0) parts.push(part('delete', `${t('edit.tag.delete')} ${deleteCount}`))
    breakdown.replaceChildren()
    parts.forEach((item, index) => {
      if (index > 0) breakdown.append(el('span', CLASS.editBrkSep, '·'))
      breakdown.append(item)
    })
    breakdown.hidden = parts.length === 0
    fileList.replaceChildren(...changes.map((change) => {
      const row = el('li', '')
      const tag = el('span', `${CLASS.editFileTag} ${change.action}`)
      tag.append(document.createElement('i'), document.createTextNode(change.action === 'restore' ? t('edit.tag.restore') : t('edit.tag.delete')))
      row.append(el('span', CLASS.editFilePath, change.path), tag)
      return row
    }))
    files.append(fileList)
    fileSwitch.hidden = false
  })().catch((cause: unknown) => {
    rewindLog.warn('edit', 'edit preview failed', cause)
    if (root.isConnected) filesSummaryText.textContent = t('edit.files.failed', { message: 'unexpected error' })
  })
}
