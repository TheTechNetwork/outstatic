import { act, render, screen } from '@testing-library/react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect } from 'react'
import {
  EditorProvider,
  useEditor as useEditorContext
} from '../editor-context'
import { EditorBubble } from './editor-bubble'

let editor: Editor | null = null
let renders = 0

const TestEditor = () => {
  const { setEditor } = useEditorContext()
  const instance = useEditor({
    extensions: [StarterKit],
    content: '<p>Hello world</p>',
    immediatelyRender: false,
    shouldRerenderOnTransaction: true
  })

  useEffect(() => {
    renders++
  })

  useEffect(() => {
    editor = instance
    if (instance) setEditor(instance)
  }, [instance, setEditor])

  if (!instance) return null

  return (
    <>
      <EditorContent editor={instance} />
      {/* A new onHide on every render, as in the generative menu */}
      <EditorBubble options={{ placement: 'top', onHide: () => {} }}>
        <button>Bold</button>
      </EditorBubble>
    </>
  )
}

describe('EditorBubble', () => {
  it('settles when its options are recreated on every render', async () => {
    render(
      <EditorProvider>
        <TestEditor />
      </EditorProvider>
    )
    expect(await screen.findByText('Hello world')).toBeInTheDocument()

    renders = 0
    act(() => {
      editor?.commands.insertContent('!')
    })

    expect(renders).toBeLessThan(5)
  })
})
