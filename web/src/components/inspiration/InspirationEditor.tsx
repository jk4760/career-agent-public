import { useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { Document } from '@tiptap/extension-document'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { History } from '@tiptap/extension-history'
import { Bold } from '@tiptap/extension-bold'
import { Italic } from '@tiptap/extension-italic'
import {
  Bold as BoldIcon,
  Check,
  ChevronDown,
  Italic as ItalicIcon,
  LoaderCircle,
  MoreHorizontal,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const FONT_SIZES = [14, 16, 18, 20, 24]
const COLORS = ['#17243c', '#64748b', '#2563eb', '#0f766e', '#b45309', '#dc2626', '#7c3aed', '#000000']
const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface Props {
  title: string
  content: Record<string, unknown>
  state: SaveState
  errorMessage?: string
  hasConflict?: boolean
  autoFocus: boolean
  onTitleChange: (value: string) => void
  onContentChange: (value: Record<string, unknown>) => void
  onRetry: () => void
  onDelete: () => void
}

const StyledText = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontSize: {
        default: null,
        parseHTML: (element) => FONT_SIZES.includes(Number.parseInt(element.style.fontSize, 10)) ? element.style.fontSize : null,
        renderHTML: (attributes) => FONT_SIZES.includes(Number.parseInt(attributes.fontSize, 10)) ? { style: `font-size: ${attributes.fontSize}` } : {},
      },
    }
  },
})

function currentFormat(editor: Editor) {
  const sizes = new Set<string>()
  const colors = new Set<string>()
  let textNodes = 0
  let boldNodes = 0
  let italicNodes = 0
  editor.state.doc.nodesBetween(editor.state.selection.from, editor.state.selection.to, (node) => {
    if (!node.isText || !node.text?.length) return
    textNodes += 1
    if (node.marks.some((mark) => mark.type.name === 'bold')) boldNodes += 1
    if (node.marks.some((mark) => mark.type.name === 'italic')) italicNodes += 1
    const attributes = node.marks.find((mark) => mark.type.name === 'textStyle')?.attrs
    sizes.add(attributes?.fontSize ?? '16px')
    colors.add(attributes?.color ?? '#17243c')
  })
  if (!textNodes) {
    const attributes = editor.getAttributes('textStyle')
    if (attributes.fontSize) sizes.add(attributes.fontSize)
    if (attributes.color) colors.add(attributes.color)
  }
  return {
    bold: textNodes ? boldNodes === textNodes : editor.isActive('bold'),
    italic: textNodes ? italicNodes === textNodes : editor.isActive('italic'),
    boldMixed: boldNodes > 0 && boldNodes < textNodes,
    italicMixed: italicNodes > 0 && italicNodes < textNodes,
    fontSize: sizes.size === 1 ? [...sizes][0] : sizes.size > 1 ? '混合' : null,
    color: colors.size === 1 ? [...colors][0] : colors.size > 1 ? '混合' : null,
  }
}

export function InspirationEditor({ title, content, state, errorMessage, hasConflict, autoFocus, onTitleChange, onContentChange, onRetry, onDelete }: Props) {
  const [format, setFormat] = useState({ bold: false, italic: false, boldMixed: false, italicMixed: false, fontSize: null as string | null, color: null as string | null })
  const [fontMenu, setFontMenu] = useState(false)
  const [colorMenu, setColorMenu] = useState(false)
  const [customColor, setCustomColor] = useState('#2563eb')
  const [colorError, setColorError] = useState(false)
  const [deleteMenu, setDeleteMenu] = useState(false)
  const editorRef = useRef<Editor | null>(null)
  const composingRef = useRef(false)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [Document, Paragraph, Text, StyledText, Color, History, Bold, Italic],
    content: content.type ? content : EMPTY_DOC,
    autofocus: autoFocus ? 'start' : false,
    editorProps: {
      attributes: {
        class: 'min-h-[300px] flex-1 outline-none text-base leading-[1.8] text-[#17243c]',
        'aria-label': '灵感正文',
      },
      handleDOMEvents: {
        compositionstart: () => {
          composingRef.current = true
        },
        compositionend: () => {
          composingRef.current = false
          if (editorRef.current) onContentChange(editorRef.current.getJSON())
        },
      },
    },
    onCreate: ({ editor: current }) => {
      editorRef.current = current
      setFormat(currentFormat(current))
    },
    onUpdate: ({ editor: current }) => {
      if (!composingRef.current) onContentChange(current.getJSON())
      setFormat(currentFormat(current))
    },
    onSelectionUpdate: ({ editor: current }) => setFormat(currentFormat(current)),
  })

  if (!editor) return <p className="text-sm text-muted-foreground">编辑器加载中…</p>

  const applyStyle = (property: 'font-size' | 'color', value: string) => {
    const attribute = property === 'font-size' ? 'fontSize' : 'color'
    const { from, to, empty } = editor.state.selection
    if (empty) {
      const currentAttributes = editor.getAttributes('textStyle')
      editor.chain().focus().setMark('textStyle', { ...currentAttributes, [attribute]: value }).run()
    } else {
      const markType = editor.schema.marks.textStyle
      let transaction = editor.state.tr
      editor.state.doc.nodesBetween(from, to, (node, position) => {
        if (!node.isText || !node.text?.length) return
        const start = Math.max(from, position)
        const end = Math.min(to, position + node.nodeSize)
        if (end <= start) return
        const currentAttributes = node.marks.find((mark) => mark.type.name === 'textStyle')?.attrs ?? {}
        transaction = transaction.addMark(start, end, markType.create({ ...currentAttributes, [attribute]: value }))
      })
      editor.view.dispatch(transaction.scrollIntoView())
      editor.chain().focus().run()
    }
    setFontMenu(false)
    setColorMenu(false)
    setFormat(currentFormat(editor))
  }

  const applyCustomColor = () => {
    if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(customColor)) {
      setColorError(true)
      return
    }
    setColorError(false)
    applyStyle('color', customColor)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex items-start justify-between gap-3">
        <Input
          aria-label="灵感标题"
          className="h-auto min-w-0 flex-1 border-0 bg-transparent p-0 text-[28px] font-semibold leading-snug tracking-[-0.02em] shadow-none focus-visible:ring-0"
          placeholder="给这个想法起个名字…"
          maxLength={200}
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
        />
        <div className="relative shrink-0">
          <Button variant="ghost" size="icon-sm" aria-label="更多操作" onClick={() => setDeleteMenu((value) => !value)}>
            <MoreHorizontal />
          </Button>
          {deleteMenu && (
            <div className="absolute top-9 right-0 z-30 w-36 rounded-md border bg-white p-1 shadow-lg">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-sm text-destructive hover:bg-destructive/10"
                onClick={() => { setDeleteMenu(false); onDelete() }}
              >
                <Trash2 className="size-4" />删除灵感
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="sticky top-0 z-20 mt-5 flex flex-wrap items-center gap-1 border-y bg-white py-2">
        <Button variant="ghost" size="icon-sm" aria-label="加粗（Ctrl/Cmd+B）" aria-pressed={format.bold} title={format.boldMixed ? '选区包含部分加粗文字' : '加粗（Ctrl/Cmd+B）'} className={format.bold ? 'bg-accent text-primary' : format.boldMixed ? 'bg-muted text-foreground' : ''} onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().toggleBold().run() }}>
          <BoldIcon />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="斜体（Ctrl/Cmd+I）" aria-pressed={format.italic} title={format.italicMixed ? '选区包含部分斜体文字' : '斜体（Ctrl/Cmd+I）'} className={format.italic ? 'bg-accent text-primary' : format.italicMixed ? 'bg-muted text-foreground' : ''} onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().toggleItalic().run() }}>
          <ItalicIcon />
        </Button>
        <div className="relative">
          <Button variant="ghost" size="sm" aria-label="字号" onClick={() => { setFontMenu((value) => !value); setColorMenu(false) }}>
            {format.fontSize ?? '16px'}<ChevronDown className="size-3.5" />
          </Button>
          {fontMenu && (
            <div className="absolute top-9 left-0 z-30 w-28 rounded-md border bg-white p-1 shadow-lg">
              {FONT_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-sm hover:bg-muted"
                  onMouseDown={(event) => { event.preventDefault(); applyStyle('font-size', `${size}px`) }}
                >
                  {size}px{format.fontSize === `${size}px` && <Check className="size-3.5 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative">
          <Button variant="ghost" size="icon-sm" aria-label="文字颜色" onClick={() => { setColorMenu((value) => !value); setFontMenu(false) }}>
            <span className="text-base font-medium leading-none" style={{ textDecoration: 'underline', textDecorationColor: format.color ?? '#64748b', textDecorationThickness: 2 }}>A</span>
          </Button>
          {colorMenu && (
            <div className="absolute top-9 left-0 z-30 w-64 rounded-md border bg-white p-3 shadow-lg">
              <div className="grid grid-cols-4 gap-2">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`颜色 ${color}`}
                    className="flex size-10 items-center justify-center rounded-md border"
                    style={{ backgroundColor: color }}
                    onMouseDown={(event) => { event.preventDefault(); applyStyle('color', color) }}
                  >
                    {format.color === color && <Check className="size-4 text-white" />}
                  </button>
                ))}
              </div>
              <div className="mt-3 border-t pt-3">
                <label className="text-xs text-muted-foreground" htmlFor="custom-color">自定义 HEX</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="custom-color"
                    aria-label="自定义 HEX 颜色"
                    className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm"
                    value={customColor}
                    onChange={(event) => { setCustomColor(event.target.value); setColorError(false) }}
                  />
                  <input
                    aria-label="选择颜色"
                    type="color"
                    className="h-9 w-10 cursor-pointer rounded border bg-white p-0.5"
                    value={/^#[0-9a-fA-F]{6}$/.test(customColor) ? customColor : '#2563eb'}
                    onChange={(event) => setCustomColor(event.target.value)}
                  />
                </div>
                {colorError && <p className="mt-1 text-xs text-destructive">请输入 #RGB 或 #RRGGBB 格式</p>}
                <Button size="sm" className="mt-2 w-full" onMouseDown={(event) => { event.preventDefault(); applyCustomColor() }}>应用颜色</Button>
              </div>
            </div>
          )}
        </div>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button variant="ghost" size="icon-sm" aria-label="撤销" disabled={!editor.can().undo()} onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().undo().run() }}>
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="重做" disabled={!editor.can().redo()} onMouseDown={(event) => { event.preventDefault(); editor.chain().focus().redo().run() }}>
          <Redo2 />
        </Button>
      </div>

      <div className="relative flex-1 overflow-y-auto py-5">
        {editor.isEmpty && <span className="pointer-events-none absolute top-5 left-0 text-muted-foreground">先记下一句话…</span>}
        <EditorContent editor={editor} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs text-muted-foreground">
        <span>{editor.getText().length} 字 · 实时自动保存</span>
        {state === 'saving' && <span className="inline-flex items-center gap-1"><LoaderCircle className="size-3.5 animate-spin" />正在自动保存…</span>}
        {state === 'saved' && <span className="inline-flex items-center gap-1"><Check className="size-3.5 text-emerald-600" />已自动保存</span>}
        {state === 'error' && (
          <span className="inline-flex flex-wrap items-center gap-2 text-amber-700">
            保存失败{errorMessage ? `：${errorMessage}` : ''}，内容仍保留
            <button type="button" className="underline underline-offset-2" onClick={onRetry}>{hasConflict ? '查看冲突' : '重试'}</button>
          </span>
        )}
      </div>
    </div>
  )
}
