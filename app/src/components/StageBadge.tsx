import { stageById, type StageId } from '../data'

const ICON: Record<StageId, string> = { lei: '§', proposta: '✎', imprensa: '❝' }

/** Source pill: icon + label (+ shape in CSS), so the stage never relies on colour alone. */
export function StageBadge({ stage }: { stage: StageId }) {
  const s = stageById.get(stage)
  return (
    <span className={`badge badge-${stage}`} title={s?.desc}>
      <span aria-hidden>{ICON[stage]}</span> {s?.pt}
    </span>
  )
}
