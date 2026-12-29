// Shows article text that uses simple Markdown: # headings, - bullet lists, 1. numbered lists
// and **bold**. It builds normal React elements (no raw HTML), so article text can never run scripts.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  )
}

const HEADINGS = {
  1: ['h2', 'mt-8 text-2xl font-semibold text-ink'],
  2: ['h3', 'mt-6 text-xl font-semibold text-ink'],
  3: ['h4', 'mt-5 text-lg font-semibold text-ink'],
}

export default function SimpleMarkdown({ text = '' }) {
  const elements = []
  let paragraph = []
  let list = null

  const flushParagraph = () => {
    if (paragraph.length) elements.push(<p key={elements.length}>{inline(paragraph.join(' '))}</p>)
    paragraph = []
  }
  const flushList = () => {
    if (list) {
      const Tag = list.type
      elements.push(
        <Tag key={elements.length} className={`space-y-1 pl-6 ${list.type === 'ul' ? 'list-disc' : 'list-decimal'}`}>
          {list.items.map((item, i) => <li key={i}>{inline(item)}</li>)}
        </Tag>,
      )
    }
    list = null
  }

  text.replace(/\r\n/g, '\n').split('\n').forEach((raw) => {
    const line = raw.trim()
    if (!line) {
      flushParagraph()
      flushList()
      return
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      flushList()
      const [Tag, className] = HEADINGS[heading[1].length]
      elements.push(<Tag key={elements.length} className={className}>{heading[2]}</Tag>)
      return
    }
    const bullet = line.match(/^[-*]\s+(.*)$/)
    const numbered = line.match(/^\d+[.)]\s+(.*)$/)
    if (bullet || numbered) {
      flushParagraph()
      const type = bullet ? 'ul' : 'ol'
      if (list && list.type !== type) flushList()
      if (!list) list = { type, items: [] }
      list.items.push((bullet || numbered)[1])
      return
    }
    flushList()
    paragraph.push(line)
  })
  flushParagraph()
  flushList()

  return <div className="space-y-4 text-base leading-7 text-stone-700">{elements}</div>
}
