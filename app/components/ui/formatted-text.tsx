import React from "react"
import ReactMarkdown from "react-markdown"
import remarkMath from "remark-math"
import rehypeKatex from "rehype-katex"
import "katex/dist/katex.min.css"

interface FormattedTextProps {
  content: string
  className?: string
  onVisualizationClick?: (id: string) => void
}

function preprocessLaTeX(content: string): string {
  if (!content) return ""
  // Normalize both escaped brackets \\[ \\] \\( \\) and normal escaped brackets \[ \] \( \)
  return content
    .replace(/\\\[/g, "$$")
    .replace(/\\\]/g, "$$")
    .replace(/\\\(/g, "$")
    .replace(/\\\)/g, "$")
}

export const FormattedText = React.memo(function FormattedText({
  content,
  className = "",
  onVisualizationClick,
}: Readonly<FormattedTextProps>) {
  const normalizedContent = preprocessLaTeX(content)

  return (
    <div className={`prose prose-sm dark:prose-invert max-w-none text-xs leading-relaxed ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0 leading-normal">{children}</p>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-primary/60 bg-muted/20 pl-3 py-1 italic text-muted-foreground">
              {children}
            </blockquote>
          ),
          code: ({ children, className: codeClass }) => {
            const isInline = !codeClass?.includes("language-")
            if (isInline) {
              return (
                <code className="rounded-none border border-border/40 bg-muted/80 px-1 py-0.5 font-mono text-[10.5px] font-semibold text-foreground">
                  {children}
                </code>
              )
            }
            return (
              <pre className="my-2 overflow-x-auto border border-border bg-zinc-950 p-2.5 font-mono text-[10.5px] text-zinc-50 rounded-none leading-relaxed select-text">
                <code>{children}</code>
              </pre>
            )
          },
          ul: ({ children }) => <ul className="mb-2 last:mb-0 list-disc pl-4 flex flex-col gap-1">{children}</ul>,
          ol: ({ children }) => <ol className="mb-2 last:mb-0 list-decimal pl-4 flex flex-col gap-1">{children}</ol>,
          li: ({ children }) => <li className="leading-normal">{children}</li>,
          h1: ({ children }) => <h1 className="text-sm font-bold mt-2 mb-1">{children}</h1>,
          h2: ({ children }) => <h2 className="text-xs font-bold mt-2 mb-1">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xs font-semibold mt-1.5 mb-1">{children}</h3>,
          a: ({ href, children }) => {
            if (href?.startsWith("viz:")) {
              const vizId = href.slice(4)
              return (
                <button
                  type="button"
                  onClick={() => onVisualizationClick?.(vizId)}
                  className="text-primary underline hover:text-primary/80 transition-colors font-semibold align-baseline p-0 bg-transparent border-none cursor-pointer hover:no-underline inline-block rounded-none focus:outline-none"
                >
                  {children}
                </button>
              )
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary/80 transition-colors font-semibold"
              >
                {children}
              </a>
            )
          },
          table: ({ children }) => (
            <div className="my-2 w-full overflow-x-auto">
              <table className="w-full border-collapse border border-border text-[10.5px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-muted/80 font-bold">{children}</thead>,
          tbody: ({ children }) => <tbody>{children}</tbody>,
          tr: ({ children }) => <tr className="border-b border-border last:border-0">{children}</tr>,
          th: ({ children }) => <th className="border border-border p-1.5 text-left font-semibold">{children}</th>,
          td: ({ children }) => <td className="border border-border p-1.5">{children}</td>,
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  )
})
