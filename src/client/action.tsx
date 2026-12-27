/**
 * The ↶ action button: the one message-action control this plugin renders.
 *
 * Durable user rows use the official `conversation.chat.user-actions` slot; the
 * steering takeover (`mount.tsx`) mounts it in the steering row's actions row;
 * the pending layer (`pending-mount.tsx`) portals the same button, with the
 * retract copy and a marker, into an unclaimed steering bubble.
 *
 * The action only records intent: a click opens the popover variant, which
 * confirms and runs the v1 commit or the queue mutation (see `popover.ts`,
 * `rewind-flow.ts`, `retract.ts`); the host remains the authority.
 *
 * @module dsh-rewind/client/action
 */

import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TakeoverStore } from './claim.ts'
import { RewindIcon } from './icon.tsx'
import type { RewindKey } from './locales.ts'
import type { RowAction, RowActionRenderer } from './mount.tsx'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

/** The shared button's inputs. */
export interface RewindActionButtonProps {
  readonly t: Translate
  /** Dictionary keys of the tooltip and the aria label. */
  readonly titleKey: RewindKey
  readonly ariaKey: RewindKey
  /** Mark the pre-admission variant: the pending layer uses it to skip its own button. */
  readonly pending?: boolean
  /** Open the action's popover variant, anchored at the button. */
  readonly onOpen: (anchor: HTMLElement) => void
}

/** The row's action chrome, matching the official Copy/branch buttons. */
export function RewindActionButton({ t, titleKey, ariaKey, pending = false, onOpen }: RewindActionButtonProps): ReactNode {
  return (
    <Tooltip label={t(titleKey)} side="bottom">
      <button
        type="button"
        className={CLASS.action}
        aria-label={t(ariaKey)}
        aria-haspopup="dialog"
        data-pending-retract={pending || undefined}
        onClick={event => {
          event.stopPropagation()
          onOpen(event.currentTarget)
        }}
      >
        <RewindIcon size={15} />
      </button>
    </Tooltip>
  )
}

/**
 * One row's action, gated on the live takeover state: a full action claim or a
 * button-face takeover removes the button from the document, and releasing
 * either restores it.
 */
function GatedRowAction(props: {
  readonly takeover: TakeoverStore
  readonly t: Translate
  readonly open: (anchor: HTMLElement) => void
  readonly titleKey: RewindKey
  readonly ariaKey: RewindKey
}): ReactNode {
  const takeover = useSyncExternalStore(props.takeover.subscribe, props.takeover.getSnapshot, props.takeover.getSnapshot)
  if (takeover.buttonYield) return null
  return <RewindActionButton t={props.t} titleKey={props.titleKey} ariaKey={props.ariaKey} onOpen={props.open} />
}

/**
 * One gated button for an eligible session, nothing otherwise or while a
 * third-party claim or button takeover owns the trigger.
 */
function gatedEntry<P extends { readonly sessionId: string }>(
  t: Translate,
  eligible: (sessionId: string) => boolean,
  open: (props: P, anchor: HTMLElement) => void,
  takeover: TakeoverStore,
): (props: P) => ReactNode {
  return props => (eligible(props.sessionId) ? (
    <GatedRowAction
      takeover={takeover}
      t={t}
      titleKey="button.title"
      ariaKey="button.aria"
      open={anchor => open(props, anchor)}
    />
  ) : null)
}

/** The A2 mount's action renderer (the steering row it takes over). */
export function rewindActionRenderer(
  t: Translate,
  eligible: (sessionId: string) => boolean,
  open: (row: RowAction, anchor: HTMLElement) => void,
  takeover: TakeoverStore,
): RowActionRenderer {
  return gatedEntry(t, eligible, open, takeover)
}

/** One durable user message addressed by the official user-action slot. */
export interface UserActionTarget {
  readonly sessionId: string
  readonly messageId: string
}

/** Minimal chat-node face for the target-text seed (identity and text blocks). */
interface ChatNodeText {
  readonly kind: string
  readonly anchorSeq?: number
  readonly seq?: number
  readonly data: {
    readonly messageId?: string
    readonly content?: readonly { readonly type: string; readonly text?: string }[]
    readonly time?: number
  }
}

/** The session-standard `useChat` selector hook, structurally typed. */
export interface UserActionSlotProps extends UserActionTarget {
  readonly useChat: <T>(selector: (snapshot: { readonly nodes: { values(): readonly ChatNodeText[] } }) => T) => T
  readonly t: Translate
}

/** Join the node's text blocks, matching the host's withdrawal text. */
function textOf(nodes: { values(): readonly ChatNodeText[] }, messageId: string): string {
  for (const node of nodes.values()) {
    if (node.kind !== 'user' || node.data.messageId !== messageId) continue
    return (node.data.content ?? [])
      .map(block => block.type === 'text' ? block.text ?? '' : '')
      .join('')
  }
  return ''
}

/** The official `conversation.chat.user-actions` entry (durable message id). */
export function rewindSlotEntry(
  eligible: (sessionId: string) => boolean,
  open: (target: UserActionTarget, anchor: HTMLElement, text: string) => void,
  takeover: TakeoverStore,
  openEdit?: (info: EditTargetInfo, anchor: HTMLElement) => void,
): (props: UserActionSlotProps) => ReactNode {
  return function UserActionEntry(props: UserActionSlotProps): ReactNode {
    // The slot carries identity only; the chat store is the client-side text
    // source, so the target line does not wait for the preview transport.
    const nodes = props.useChat(snapshot => snapshot.nodes)
    if (!eligible(props.sessionId)) return null
    const rewind = (
      <GatedRowAction
        takeover={takeover}
        t={props.t}
        titleKey="button.title"
        ariaKey="button.aria"
        open={anchor => open({ sessionId: props.sessionId, messageId: props.messageId }, anchor, textOf(nodes, props.messageId))}
      />
    )
    if (openEdit === undefined) return rewind
    // The pencil follows the rewind button in the same action row. Both are
    // rendered by this one slot entry so the fork's edit button travels with
    // the rewind button inside the official user-actions list.
    const info = editTargetInfo(nodes, props.sessionId, props.messageId)
    return (
      <>
        {rewind}
        <GatedEditAction takeover={takeover} t={props.t} open={anchor => openEdit(info, anchor)} />
      </>
    )
  }
}

/** The pencil glyph, drawn to the row's 15px glyph scale and 1.25 stroke. */
const EDIT_ICON = (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M9.6 3.1 12.9 6.4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    <path d="M3 13.1v-2.7l7.3-7.3a1.55 1.55 0 0 1 2.2 0l.4.4a1.55 1.55 0 0 1 0 2.2L5.6 13.1H3z" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** The pencil action: opens the edit-and-resend dialog for one durable user row. */
export function EditActionButton({ t, onOpen }: { readonly t: Translate; readonly onOpen: (anchor: HTMLElement) => void }): ReactNode {
  return (
    <Tooltip label={t('edit.button.title')} side="bottom">
      <button
        type="button"
        className={CLASS.action}
        aria-label={t('edit.button.aria')}
        aria-haspopup="dialog"
        onClick={event => {
          event.stopPropagation()
          onOpen(event.currentTarget)
        }}
      >
        {EDIT_ICON}
      </button>
    </Tooltip>
  )
}

/** Everything the edit dialog needs about the clicked durable user message. */
export interface EditTargetInfo {
  readonly target: UserActionTarget
  readonly text: string
  readonly time?: number
  /** Visible conversation nodes after the target that the send will withdraw. */
  readonly withdrawnMessages: number
}

/** One row's pencil, gated on the live takeover state like the rewind button. */
function GatedEditAction(props: {
  readonly takeover: TakeoverStore
  readonly t: Translate
  readonly open: (anchor: HTMLElement) => void
}): ReactNode {
  const takeover = useSyncExternalStore(props.takeover.subscribe, props.takeover.getSnapshot, props.takeover.getSnapshot)
  if (takeover.buttonYield) return null
  return <EditActionButton t={props.t} onOpen={props.open} />
}

/** Collapse one chat snapshot into the edit target's seed, time and impact count. */
function editTargetInfo(nodes: { values(): readonly ChatNodeText[] }, sessionId: string, messageId: string): EditTargetInfo {
  const all = [...nodes.values()]
  const targetNode = all.find(node => node.kind === 'user' && node.data.messageId === messageId)
  const anchorSeq = targetNode?.anchorSeq ?? targetNode?.seq
  const time = typeof targetNode?.data?.time === 'number' ? targetNode.data.time : undefined
  let withdrawnMessages = 0
  if (anchorSeq !== undefined) {
    for (const node of all) {
      if (node.kind !== 'user' && node.kind !== 'assistant') continue
      const seq = node.anchorSeq ?? node.seq
      if (seq !== undefined && seq > anchorSeq) withdrawnMessages += 1
    }
  }
  return {
    target: { sessionId, messageId },
    text: textOf(nodes, messageId),
    ...(time === undefined ? {} : { time }),
    withdrawnMessages,
  }
}

/**
 * The pencil entry for the official `conversation.chat.user-actions` slot:
 * durable user messages only (steering rows are not part of that slot), sitting
 * after the rewind button in the same action row.
 */
export function editSlotEntry(
  eligible: (sessionId: string) => boolean,
  open: (info: EditTargetInfo, anchor: HTMLElement) => void,
  takeover: TakeoverStore,
): (props: UserActionSlotProps) => ReactNode {
  return function EditSlotEntry(props: UserActionSlotProps): ReactNode {
    const nodes = props.useChat(snapshot => snapshot.nodes)
    if (!eligible(props.sessionId)) return null
    const info = editTargetInfo(nodes, props.sessionId, props.messageId)
    return (
      <GatedEditAction
        takeover={takeover}
        t={props.t}
        open={anchor => open(info, anchor)}
      />
    )
  }
}
