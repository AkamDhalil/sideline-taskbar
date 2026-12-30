import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { BoardView } from './components/BoardView'
import { FilterBar } from './components/FilterBar'
import { Header } from './components/Header'
import { Pet, usePetFits } from './components/Pet'
import { BoardSkeleton, EmptyBoard, LoadError } from './components/States'
import { TagManager } from './components/TagManager'
import { NewTaskDialog, TaskDetail } from './components/TaskDialogs'
import { ThemePicker } from './components/ThemePicker'
import { Toast } from './components/Toast'
import { BACKDROP, loadImage } from './lib/backdrops'
import { isFiltering, matches, NO_FILTERS, summarize } from './lib/board'
import { PET, savedPetOn, savePetOn } from './lib/pets'
import { applyTheme, saveTheme, type Theme } from './lib/themes'
import type { TagKind } from './lib/types'
import { useBoard } from './lib/useBoard'

export function App({ initialTheme }: { initialTheme: Theme }) {
  const board = useBoard()
  const [theme, setTheme] = useState(initialTheme)
  const [petOn, setPetOn] = useState(savedPetOn)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [managing, setManaging] = useState<TagKind | null>(null)
  const latestTheme = useRef(initialTheme.id)
  const searchRef = useRef<HTMLInputElement>(null)

  const { phase, data } = board
  const ready = phase.name === 'ready'
  const open = data.tasks.find((t) => t.id === openId)
  const visible = useMemo(() => new Set(data.tasks.filter((t) => matches(t, filters)).map((t) => t.id)), [data.tasks, filters])

  async function chooseTheme(next: Theme) {
    if (next.id === theme.id) return
    saveTheme(next)
    latestTheme.current = next.id
    await Promise.all([loadImage(BACKDROP[next.id].full), petOn && loadImage(PET[next.id].sheet)])
    if (latestTheme.current !== next.id) return // a later pick won while this one loaded
    const change = () => {
      applyTheme(next)
      flushSync(() => setTheme(next))
    }
    // Cross-fades the whole workspace where the browser supports it.
    if ('startViewTransition' in document) document.startViewTransition(change)
    else change()
  }

  function togglePet(on: boolean) {
    savePetOn(on)
    setPetOn(on)
  }

  useEffect(() => {
    if (!ready) return
    function onKey(e: KeyboardEvent) {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog')
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n') setCreating(true)
      else if (e.key === '/') searchRef.current?.focus()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready])

  // It walks in the search row while there is room there, and in the row above when there isn't.
  const pet = petOn && ready && <Pet theme={theme.id} tasks={data.tasks} />
  const [petSpot, petFits] = usePetFits()

  return (
    <>
      <img className="backdrop" src={BACKDROP[theme.id].full} alt="" />
      <div className="app">
        <Header stats={ready ? summarize(data.tasks) : null} onNew={() => setCreating(true)}>
          {!petFits && pet}
        </Header>
        {ready && (
          <FilterBar
            ref={searchRef}
            filters={filters}
            onChange={setFilters}
            members={data.members}
            labels={data.labels}
            shown={isFiltering(filters) ? visible.size : null}
            onManage={setManaging}
          >
            {petOn && <div className="pet-spot" ref={petSpot}>{petFits && pet}</div>}
          </FilterBar>
        )}
        <main>
          {phase.name === 'loading' && <BoardSkeleton />}
          {phase.name === 'error' && <LoadError message={phase.message} onRetry={board.load} />}
          {ready && data.tasks.length === 0 && <EmptyBoard onNew={() => setCreating(true)} onSample={board.loadSample} />}
          {ready && data.tasks.length > 0 && (
            <BoardView board={board} visible={visible} filtering={isFiltering(filters)} onOpen={setOpenId} />
          )}
        </main>
      </div>
      <ThemePicker theme={theme} onTheme={chooseTheme} petOn={petOn} onPet={togglePet} />
      {creating && <NewTaskDialog board={board} onClose={() => setCreating(false)} onManage={setManaging} />}
      {open && <TaskDetail key={open.id} task={open} board={board} onClose={() => setOpenId(null)} onManage={setManaging} />}
      {managing && <TagManager kind={managing} board={board} onClose={() => setManaging(null)} />}
      {board.problem && <Toast problem={board.problem} onClose={board.clearProblem} />}
    </>
  )
}
