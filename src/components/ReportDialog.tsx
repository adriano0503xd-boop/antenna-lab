import { useState } from 'react'
import { buildReport } from '../report'
import { saveText } from '../save'
import { TEACHER, TEAM } from '../config'
import { fHz, fix, typeName } from '../format'
import type { AntennaResult } from '../physics/antenna'
import { Check, Modal } from './ui'

export function ReportDialog({ r, onClose }: { r: AntennaResult; onClose: () => void }) {
  const [m, setM] = useState({ title: `Simulación de ${typeName(r.params.type).toLowerCase()} de ${fix(r.elec, 3)}λ a ${fHz(r.params.freq)}`, authors: TEAM.join('\n'), teacher: TEACHER, notes: '', imp: false })
  const [st, setSt] = useState('')
  const go = async () => {
    setSt('Generando figuras…')
    try {
      const h = await buildReport(r, m)
      await saveText('reporte-antenna-lab.html', h, 'text/html')
      setSt('Reporte generado. Ábralo en el navegador para imprimirlo o guardarlo como PDF.')
    } catch { setSt('No se pudo generar el reporte. Inténtelo de nuevo.') }
  }
  return (
    <Modal title="Reporte de simulación" onClose={onClose}>
      <div className="ctl">
        <div className="field"><label htmlFor="rt">Título</label><input id="rt" value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="ra">Integrantes, uno por línea</label><textarea id="ra" rows={5} value={m.authors} onChange={(e) => setM({ ...m, authors: e.target.value })} /></div>
        <div className="field"><label htmlFor="rd">Docente</label><input id="rd" value={m.teacher} onChange={(e) => setM({ ...m, teacher: e.target.value })} /></div>
        <div className="field"><label htmlFor="rn">Observaciones</label><textarea id="rn" rows={3} value={m.notes} onChange={(e) => setM({ ...m, notes: e.target.value })} /></div>
        <Check label="Incluir el análisis de impedancias del módulo 8" checked={m.imp} onChange={(imp) => setM({ ...m, imp })} />
        <button type="button" className="pri" onClick={go}>Generar reporte</button>
        {st && <p role="status">{st}</p>}
      </div>
    </Modal>
  )
}
