'use client'

import * as React from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Check, Copy, FileCode2 } from 'lucide-react'
import { cn } from '@/lib/utils'

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return extractText(node.props.children)
  return ''
}

const CodeBlock = ({ language, children }: { language: string; children: React.ReactNode }) => {
  const [copied, setCopied] = React.useState(false)
  const code = extractText(children)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-nexus-border bg-nexus-bg-secondary/80 group/code">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-nexus-border bg-nexus-bg-tertiary/60">
        <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-nexus-fg-muted">
          <FileCode2 className="w-3 h-3 text-nexus-accent" />
          {language || 'text'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-nexus-fg-muted hover:text-nexus-fg transition-colors"
          aria-label="Copy code"
        >
          {copied ? <Check className="w-3 h-3 text-nexus-accent" /> : <Copy className="w-3 h-3" />}
          {copied ? 'copied' : 'copy'}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12.5px] leading-relaxed font-mono text-nexus-fg">{children}</pre>
    </div>
  )
}

const components: Components = {
  pre({ children }) {
    const child = React.Children.toArray(children)[0]
    if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(child)) {
      const lang = (child.props.className ?? '').match(/language-([\w-]+)/)?.[1] ?? 'text'
      return <CodeBlock language={lang}>{child.props.children}</CodeBlock>
    }
    return <pre className="p-3.5 rounded-xl bg-nexus-bg-secondary border border-nexus-border overflow-x-auto font-mono text-sm">{children}</pre>
  },
  code({ className, children, ...props }) {
    const isBlock = /language-/.test(className ?? '')
    if (isBlock) {
      return <code className={className} {...props}>{children}</code>
    }
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-nexus-bg-tertiary border border-nexus-border font-mono text-[0.85em] text-nexus-accent"
        {...props}
      >
        {children}
      </code>
    )
  },
  h1: ({ children }) => <h1 className="text-xl font-bold text-nexus-fg mt-4 mb-2">{children}</h1>,
  h2: ({ children }) => (
    <h2 className="flex items-center gap-2 text-lg font-bold text-nexus-fg mt-5 mb-2">
      <span className="w-1 h-4 rounded-full bg-nexus-accent shadow-glow" />
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="text-base font-semibold text-nexus-fg mt-4 mb-1.5">{children}</h3>,
  h4: ({ children }) => <h4 className="text-sm font-semibold text-nexus-fg mt-3 mb-1">{children}</h4>,
  p: ({ children }) => <p className="text-sm leading-relaxed text-nexus-fg-secondary my-2">{children}</p>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="text-nexus-accent underline decoration-nexus-accent/40 underline-offset-2 hover:decoration-nexus-accent">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="list-disc list-outside pl-5 my-2 space-y-1 text-sm text-nexus-fg-secondary">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal list-outside pl-5 my-2 space-y-1 text-sm text-nexus-fg-secondary">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed marker:text-nexus-accent">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-nexus-accent/60 pl-3 my-3 text-sm text-nexus-fg-secondary italic">{children}</blockquote>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-nexus-border">
      <table className="w-full text-sm border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-nexus-bg-tertiary/70">{children}</thead>,
  th: ({ children }) => (
    <th className="px-3 py-2 text-left text-[11px] font-mono uppercase tracking-wider text-nexus-fg-muted border-b border-nexus-border">{children}</th>
  ),
  td: ({ children }) => <td className="px-3 py-2 text-nexus-fg-secondary border-b border-nexus-border/50">{children}</td>,
  tr: ({ children }) => <tr className="even:bg-nexus-bg-tertiary/30">{children}</tr>,
  hr: () => <hr className="my-4 border-nexus-border" />,
  strong: ({ children }) => <strong className="font-semibold text-nexus-fg">{children}</strong>,
}

export const Markdown = ({ content, className }: { content: string; className?: string }) => {
  return (
    <div className={cn('markdown-body', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
