import { useState, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface Proposition {
  number: string
  text: string
}

interface NavigationProps {
  isOpen: boolean
  onClose: () => void
  propositions: Proposition[]
  currentIndex: number
  onSelect: (index: number) => void
}

export default function Navigation({
  isOpen,
  onClose,
  propositions,
  currentIndex,
  onSelect
}: NavigationProps) {
  const [input, setInput] = useState('')
  const [focusedIndex, setFocusedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  // Auto-focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setInput('')
      setFocusedIndex(0)
    }
  }, [isOpen])

  // Parse input: detect if it's a number jump or text search
  const parseInput = useMemo(() => {
    const trimmed = input.trim()
    if (!trimmed) return { type: 'empty' as const }

    // Check if it's a direct proposition number (e.g., "42", "1.1", "693")
    const propIndex = propositions.findIndex(p => p.number === trimmed)
    if (propIndex !== -1) {
      return { type: 'exact' as const, index: propIndex }
    }

    // Otherwise it's a search term
    return { type: 'search' as const, term: trimmed.toLowerCase() }
  }, [input, propositions])

  // Filter propositions based on input
  const filteredResults = useMemo(() => {
    if (parseInput.type === 'empty') {
      return propositions.map((_, i) => i)
    }

    if (parseInput.type === 'exact') {
      return [parseInput.index]
    }

    // Text search
    const term = parseInput.term
    return propositions
      .map((prop, index) => ({ prop, index }))
      .filter(({ prop }) => {
        if (prop.number.includes(input.trim())) return true
        if (prop.text.toLowerCase().includes(term)) return true
        return false
      })
      .map(({ index }) => index)
  }, [parseInput, propositions, input])

  const handleClose = () => {
    setInput('')
    setFocusedIndex(0)
    onClose()
  }

  const handleSelect = (index: number) => {
    onSelect(index)
    handleClose()
  }

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      handleClose()
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      if (parseInput.type === 'exact') {
        handleSelect(parseInput.index)
      } else if (filteredResults.length > 0) {
        handleSelect(filteredResults[Math.min(focusedIndex, filteredResults.length - 1)])
      }
      return
    }

    // Arrow navigation in the grid
    if (!input && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      const cols = window.innerWidth >= 768 ? 14 : window.innerWidth >= 640 ? 12 : 8
      const totalItems = filteredResults.length
      let newIndex = focusedIndex

      if (e.key === 'ArrowRight') newIndex = Math.min(focusedIndex + 1, totalItems - 1)
      if (e.key === 'ArrowLeft') newIndex = Math.max(focusedIndex - 1, 0)
      if (e.key === 'ArrowDown') newIndex = Math.min(focusedIndex + cols, totalItems - 1)
      if (e.key === 'ArrowUp') newIndex = Math.max(focusedIndex - cols, 0)

      setFocusedIndex(newIndex)

      // Scroll focused button into view
      const button = gridRef.current?.querySelector(`[data-index="${newIndex}"]`)
      button?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }

  // Group propositions by ranges for section headers
  const groupedResults = useMemo(() => {
    if (parseInput.type === 'search' || parseInput.type === 'exact') {
      // For search results, just show a flat list
      return [{ label: 'Search Results', indices: filteredResults }]
    }

    // Group by ranges of 50
    const groups: { label: string; indices: number[] }[] = []
    for (let i = 0; i < filteredResults.length; i += 50) {
      const chunk = filteredResults.slice(i, i + 50)
      const startNum = propositions[chunk[0]].number
      const endNum = propositions[chunk[chunk.length - 1]].number
      groups.push({
        label: `§${startNum}–${endNum}`,
        indices: chunk
      })
    }
    return groups
  }, [filteredResults, parseInput, propositions])

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black bg-opacity-50 z-40"
            onClick={handleClose}
          />

          {/* Navigation panel */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 500 }}
            className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl z-50 max-h-[80vh] sm:max-h-[85vh] flex flex-col shadow-xl safe-bottom"
            style={{ backgroundColor: 'white' }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKeyDown}
          >
            {/* Handle */}
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-3 mb-2" />

            {/* Header with input */}
            <div className="px-4 py-2 border-b border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                  Jump
                </h3>
                <button
                  onClick={handleClose}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-all"
                  aria-label="Close"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Smart input field */}
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type number (42) or search text..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-mono"
              />

              {/* Input hint */}
              {parseInput.type === 'exact' && (
                <div className="mt-1.5 text-xs text-green-600 font-medium">
                  Press Enter to jump to §{propositions[parseInput.index].number}
                </div>
              )}
              {parseInput.type === 'search' && filteredResults.length > 0 && (
                <div className="mt-1.5 text-xs text-gray-500">
                  {filteredResults.length} match{filteredResults.length !== 1 ? 'es' : ''} • Press Enter to jump
                </div>
              )}
              {parseInput.type === 'search' && filteredResults.length === 0 && (
                <div className="mt-1.5 text-xs text-red-500">
                  No matches found
                </div>
              )}
            </div>

            {/* Content */}
            <div ref={gridRef} className="flex-1 overflow-y-auto px-4 py-3">
              {filteredResults.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-4xl text-gray-300 mb-2">∅</div>
                  <p className="text-gray-500 text-sm">No propositions found</p>
                </div>
              ) : parseInput.type === 'search' || parseInput.type === 'exact' ? (
                // Search results: clean list view
                <div className="space-y-1">
                  {filteredResults.map((propIndex, idx) => {
                    const prop = propositions[propIndex]
                    const isCurrent = propIndex === currentIndex
                    const isFocused = idx === focusedIndex
                    const excerpt = input.trim() ? getExcerpt(prop.text, input.trim()) : prop.text.substring(0, 120) + '...'

                    return (
                      <button
                        key={propIndex}
                        data-index={idx}
                        onClick={() => handleSelect(propIndex)}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-all ${
                          isCurrent
                            ? 'bg-blue-500 text-white'
                            : isFocused
                            ? 'bg-gray-100 ring-2 ring-blue-400'
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className={`text-xs font-bold font-mono mb-0.5 ${isCurrent ? 'text-white' : 'text-gray-900'}`}>
                          §{prop.number}
                        </div>
                        <div className={`text-xs leading-relaxed ${isCurrent ? 'text-blue-50' : 'text-gray-600'}`}>
                          {excerpt}
                        </div>
                      </button>
                    )
                  })}
                </div>
              ) : (
                // Grid view with section headers
                <div className="space-y-4">
                  {groupedResults.map((group) => (
                    <div key={group.label}>
                      <div className="text-xs font-bold text-gray-500 mb-2 sticky top-0 bg-white py-1">
                        {group.label}
                      </div>
                      <div className="grid grid-cols-8 sm:grid-cols-12 md:grid-cols-14 gap-1.5">
                        {group.indices.map((propIndex) => {
                          const prop = propositions[propIndex]
                          const isCurrent = propIndex === currentIndex
                          const globalIdx = filteredResults.indexOf(propIndex)
                          const isFocused = !input && globalIdx === focusedIndex

                          return (
                            <button
                              key={propIndex}
                              data-index={globalIdx}
                              onClick={() => handleSelect(propIndex)}
                              className={`relative py-2 px-1 rounded-md text-xs font-semibold font-mono transition-all ${
                                isCurrent
                                  ? 'bg-blue-500 text-white shadow-md'
                                  : isFocused
                                  ? 'bg-gray-200 ring-2 ring-blue-400'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }`}
                            >
                              {prop.number}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer hint */}
            <div className="px-4 py-2 border-t border-gray-200 text-xs text-gray-500 text-center">
              {!input ? '↑↓←→ navigate • ' : ''}Enter jump • Esc close
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

function getExcerpt(text: string, searchTerm: string): string {
  const index = text.toLowerCase().indexOf(searchTerm.toLowerCase())
  if (index === -1) return text.substring(0, 100) + '...'

  const start = Math.max(0, index - 40)
  const end = Math.min(text.length, index + searchTerm.length + 60)

  let excerpt = text.substring(start, end)
  if (start > 0) excerpt = '...' + excerpt
  if (end < text.length) excerpt = excerpt + '...'

  return excerpt
}