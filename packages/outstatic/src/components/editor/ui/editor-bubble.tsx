import { isNodeSelection } from '@tiptap/react'
import { BubbleMenu, type BubbleMenuProps } from '@tiptap/react/menus'
import { PluginKey } from '@tiptap/pm/state'
import { useEffect, useMemo, useRef, forwardRef } from 'react'
import type { ReactNode } from 'react'
import { useEditor } from '../editor-context'

export interface EditorBubbleProps extends Omit<BubbleMenuProps, 'editor'> {
  readonly children: ReactNode
}

type EditorBubbleVisibilityArgs = Pick<
  Parameters<NonNullable<BubbleMenuProps['shouldShow']>>[0],
  'editor' | 'state'
>

export const shouldShowEditorBubble = ({
  editor,
  state
}: EditorBubbleVisibilityArgs) => {
  const { selection } = state
  const { empty } = selection

  // don't show bubble menu if:
  // - the editor is not editable
  // - the selection is inside an image, code block, or MDX block
  // - the selection is empty
  // - the selection is a node selection (for drag handles)
  if (
    !editor.isEditable ||
    editor.isActive('image') ||
    editor.isActive('codeBlock') ||
    editor.isActive('mdxBlock') ||
    empty ||
    isNodeSelection(selection)
  ) {
    return false
  }

  return true
}

const editorBubbleKey = new PluginKey('editorBubble')

export const EditorBubble = forwardRef<HTMLDivElement, EditorBubbleProps>(
  ({ children, options, ...rest }, ref) => {
    const { editor: currentEditor } = useEditor()
    const placement = options?.placement
    const onHide = options?.onHide

    const onHideRef = useRef(onHide)
    useEffect(() => {
      onHideRef.current = onHide
    }, [onHide])

    // BubbleMenu dispatches a transaction whenever its options change, and each
    // transaction renders this component again. An inline onHide would therefore
    // loop forever, so the options stay the same until the placement changes.
    const menuOptions = useMemo(
      () => ({ placement, onHide: () => onHideRef.current?.() }),
      [placement]
    )

    // Move the open menu when its placement changes
    useEffect(() => {
      if (!currentEditor || currentEditor.isDestroyed || !placement) return

      currentEditor.view.dispatch(
        currentEditor.state.tr.setMeta(editorBubbleKey, 'updatePosition')
      )
    }, [currentEditor, placement])

    if (!currentEditor) return null

    return (
      // We need to add this because of https://github.com/ueberdosis/tiptap/issues/2658
      <div ref={ref}>
        <BubbleMenu
          pluginKey={editorBubbleKey}
          shouldShow={shouldShowEditorBubble}
          {...rest}
          options={menuOptions}
          editor={currentEditor}
        >
          {children}
        </BubbleMenu>
      </div>
    )
  }
)

EditorBubble.displayName = 'EditorBubble'

export default EditorBubble
