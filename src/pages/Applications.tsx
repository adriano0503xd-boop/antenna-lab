import { useState } from 'react'
import { BANDS } from '../components/Controls'
import { Head, Num, Panel, Tex } from '../components/ui'
import { C0, halfWaveLength, quarterWaveLength, wavelength } from '../physics/antenna'
import { eng, fHz, fix, fM, fW, POW } from '../format'
import { go } from '../nav'
import { setParams, useAntenna } from '../state/store'

const USE: Record<number, string> = {
  433e6: 'Telemetría, mandos a distancia y sensores de baja velocidad', 915e6: 'LoRa, lectura RFID UHF y redes de sensores',
  2.4e9: 'Wi-Fi, Bluetooth, Zigbee', 5.8e9: 'Wi-Fi, enlaces punto a punto, video en drones',
}
const T = ({ x, y, children, a = 'middle' }: { x: number; y: number; children: string; a?: 'start' | 'middle' | 'end' }) => <text x={x} y={y} textAnchor={a}>{children}</text>
const Box = ({ x, y, w, h = 46, t }: { x: number; y: number; w: number; h?: number; t: string[] }) => <g><rect x={x} y={y} width={w} height={h} className="bx" />{t.map((s, i) => <T key={s} x={x + w / 2} y={y + h / 2 + 5 + (i - (t.length - 1) / 2) * 17}>{s}</T>)}</g>
const Dip = ({ x, y, s = 34 }: { x: number; y: number; s?: number }) => <g className="wire"><line x1={x} x2={x} y1={y - s} y2={y - 3} /><line x1={x} x2={x} y1={y + 3} y2={y + s} /></g>
const Defs = () => <defs><marker id="a2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 1 10 5 0 9z" className="arh" /></marker></defs>

export default function Applications() {
  const r = useAntenna()
  const [d, setD] = useState(1), [pt, setPt] = useState(20), [gr, setGr] = useState(2.15), [sens, setSens] = useState(-90)
  const f = r.params.freq
  const fspl = 20 * Math.log10((4 * Math.PI * d * 1000 * f) / C0)
  const pr = pt + r.GdBi + gr - fspl, far = d * 1000 >= r.rFar
  const reach = (C0 / (4 * Math.PI * f)) * 10 ** ((pt + r.GdBi + gr - sens) / 20)
  return (
    <div className="page">
      <Head title="Aplicaciones reales">Dónde se usan estas antenas, cómo entran en un enlace y con qué instrumentos se verifican.</Head>
      <Panel title="Bandas habituales y dimensiones resultantes">
        <div className="scroll"><table><thead><tr><th>Banda</th><th>λ</th><th>Dipolo λ/2</th><th>Monopolo λ/4</th><th>Usos frecuentes</th><th></th></tr></thead>
          <tbody>{BANDS.map(([b, t]) => <tr key={b}><td>{t}</td><td>{fM(wavelength(b))}</td><td>{fM(halfWaveLength(b))}</td><td>{fM(quarterWaveLength(b))}</td><td>{USE[b]}</td>
            <td><button type="button" onClick={() => { setParams({ type: 'dipole', freq: b, length: halfWaveLength(b) }); go('simulador') }}>Simular</button></td></tr>)}</tbody></table></div>
        <p className="mute">Las potencias y canales permitidos dependen de la regulación de cada país. En el Perú, consulte el Plan Nacional de Atribución de Frecuencias del MTC.</p>
      </Panel>
      <Panel title="La antena en un sistema de radiocomunicaciones">
        <div className="scroll"><svg viewBox="0 0 900 190" className="dia" role="img" aria-label="Cadena de un enlace de radio: transmisor, línea, antena, propagación, antena, línea y receptor">
          <Defs /><Box x={14} y={72} w={120} t={['Transmisor']} /><Box x={172} y={72} w={120} t={['Línea y red', 'de adaptación']} /><Dip x={345} y={95} />
          <line x1={134} x2={170} y1={95} y2={95} className="wr" markerEnd="url(#a2)" /><line x1={292} x2={342} y1={95} y2={95} className="wr" />
          {[0, 1, 2].map((i) => <path key={i} d={`M${376 + i * 20} ${74 - i * 8}q${14 + i * 4} ${21 + i * 8} 0 ${42 + i * 16}`} className="wave" />)}
          <line x1={452} x2={528} y1={95} y2={95} className="wr" strokeDasharray="5 5" markerEnd="url(#a2)" /><T x={450} y={160}>Propagación: pérdida de espacio libre</T>
          <Dip x={555} y={95} /><line x1={558} x2={606} y1={95} y2={95} className="wr" /><Box x={608} y={72} w={120} t={['Línea y red', 'de adaptación']} /><line x1={728} x2={764} y1={95} y2={95} className="wr" markerEnd="url(#a2)" /><Box x={766} y={72} w={120} t={['Receptor']} />
          <T x={345} y={48}>Antena Tx</T><T x={555} y={48}>Antena Rx</T></svg></div>
        <div className="g2"><div className="ctl">
          <div className="row two"><Num label="Potencia aceptada por la antena Tx" value={pt} unit="dBm" min={-60} max={90} onChange={setPt} /><Num label="Distancia" value={d} unit="km" min={0.0001} max={1e6} onChange={setD} /></div>
          <div className="row two"><Num label="Ganancia de la antena Rx" value={gr} unit="dBi" min={-30} max={60} onChange={setGr} /><Num label="Sensibilidad del receptor" value={sens} unit="dBm" min={-180} max={30} onChange={setSens} /></div>
          <p className="mute">La antena transmisora es la activa en el simulador: {fix(r.GdBi)} dBi a {fHz(f)}.</p></div>
          <div><Tex block>{'P_r = P_t + G_t + G_r - 20\\log_{10}\\!\\left(\\frac{4\\pi d}{\\lambda}\\right)'}</Tex>
            <table><tbody><tr><th>Pérdida de espacio libre</th><td>{fix(fspl)} dB</td></tr><tr><th>Potencia recibida (P<sub>r</sub>)</th><td>{fix(pr)} dBm ({eng(10 ** (pr / 10) / 1000, [...POW, [1e-12, 'pW'], [1e-15, 'fW']])})</td></tr>
              <tr><th>Margen sobre la sensibilidad</th><td>{fix(pr - sens)} dB</td></tr><tr><th>Alcance teórico en espacio libre</th><td>{reach >= 1000 ? `${fix(reach / 1000)} km` : fM(reach)}</td></tr></tbody></table>
            {!far && <p className="err">La distancia es menor que la de campo lejano ({fM(r.rFar)}): la ecuación de Friis no es aplicable.</p>}</div></div>
        <p>La ecuación de Friis supone línea de vista, antenas orientadas y polarizadas igual, sin reflexiones ni obstáculos. Un enlace real necesita margen adicional por desvanecimiento. Potencia transmitida: {fW(10 ** (pt / 10) / 1000)}.</p>
      </Panel>
      <div className="g2">
        <Panel title="Dónde se usa un dipolo"><ul><li>Referencia de ganancia y calibración: su comportamiento se conoce por teoría.</li><li>Elemento activo de antenas Yagi-Uda y de arreglos de dipolos en radiobases.</li><li>Recepción de FM y TV, y comunicaciones en HF con dipolos de alambre.</li><li>Sensores y etiquetas RFID, con versiones plegadas para reducir tamaño.</li></ul></Panel>
        <Panel title="Dónde se usa un monopolo"><ul><li>Vehículos y embarcaciones, donde la carrocería hace de plano de tierra.</li><li>Radiodifusión AM: el mástil completo es la antena y el suelo se refuerza con radiales.</li><li>Módulos de comunicación inalámbrica, con el cobre de la placa como plano.</li><li>Equipos portátiles, en los que un plano pequeño desvía el patrón del ideal.</li></ul></Panel>
      </div>
      <Panel title="Medición de patrones en cámara anecoica">
        <div className="art"><svg viewBox="0 0 560 330" className="dia" role="img" aria-label="Cámara anecoica con antena bajo prueba sobre posicionador y antena de referencia">
          <Defs /><rect x={20} y={20} width={520} height={220} className="bx" />
          {Array.from({ length: 25 }, (_, i) => <g key={i} className="abs"><path d={`M${30 + i * 20} 21l10 22 10-22z`} /><path d={`M${30 + i * 20} 239l10-22 10 22z`} /></g>)}
          {Array.from({ length: 9 }, (_, i) => <g key={i} className="abs"><path d={`M21 ${41 + i * 20}l22 10-22 10z`} /><path d={`M539 ${41 + i * 20}l-22 10 22 10z`} /></g>)}
          <path d="M120 112l44-18v56l-44-18z" className="metalf" /><line x1={105} x2={120} y1={122} y2={122} className="wire" /><T x={132} y={80}>Antena de referencia</T>
          <Dip x={420} y={118} s={30} /><line x1={420} x2={420} y1={152} y2={206} className="wr" /><path d="M392 200a28 9 0 1 0 56 0" className="wave" markerEnd="url(#a2)" /><T x={420} y={76}>Antena bajo prueba</T>
          <line x1={178} x2={398} y1={122} y2={122} className="wr" markerStart="url(#a2)" markerEnd="url(#a2)" /><T x={290} y={112}>r ≥ 2D²/λ</T>
          <Box x={200} y={268} w={160} t={['Analizador vectorial']} /><path d="M105 122V291H200M420 206V291H360" className="wr" /></svg>
          <div><p>El material absorbente, normalmente pirámides de espuma con carbón, atenúa las reflexiones y simula el espacio libre. La antena bajo prueba gira sobre un posicionador mientras se registra el nivel recibido en cada ángulo.</p>
            <ol><li>Separar las antenas al menos la distancia de campo lejano. Para la antena activa: {fM(r.rFar)}.</li><li>Alinear alturas y polarizaciones.</li><li>Girar en θ con φ fijo para el plano E; repetir para el plano H.</li><li>Comparar con una antena de ganancia conocida para obtener la ganancia absoluta.</li></ol>
            <p>Si la distancia necesaria no cabe en la cámara, se mide en campo cercano y se transforma a campo lejano. El procedimiento está en la norma IEEE 149.</p></div></div>
      </Panel>
      <Panel title="Uso del analizador vectorial de redes (VNA)">
        <div className="art"><svg viewBox="0 0 560 250" className="dia" role="img" aria-label="Analizador vectorial de redes conectado a una antena, con acoplador que separa la onda incidente y la reflejada">
          <Defs /><rect x={20} y={40} width={330} height={170} className="bx" /><T x={185} y={30}>Analizador vectorial de redes</T>
          <Box x={36} y={70} w={92} t={['Generador']} /><Box x={176} y={70} w={104} t={['Acoplador']} /><Box x={36} y={146} w={92} t={['Referencia a₁']} /><Box x={176} y={146} w={104} t={['Reflejada b₁']} />
          <line x1={128} x2={174} y1={93} y2={93} className="wr" markerEnd="url(#a2)" /><line x1={82} x2={82} y1={116} y2={144} className="wr" markerEnd="url(#a2)" /><line x1={228} x2={228} y1={116} y2={144} className="wr" markerEnd="url(#a2)" />
          <line x1={280} x2={480} y1={93} y2={93} className="wr" /><circle cx={350} cy={93} r={7} className="metalf" /><T x={378} y={122}>Puerto 1</T><Dip x={484} y={93} s={42} />
          <line x1={392} x2={450} y1={80} y2={80} className="inc" markerEnd="url(#a2)" /><line x1={450} x2={392} y1={66} y2={66} className="ref" markerEnd="url(#a2)" /><T x={484} y={158}>Antena</T></svg>
          <div><p>El VNA envía una señal conocida y mide la amplitud y la fase de la que regresa. Su cociente es el parámetro S₁₁, que coincide con el coeficiente de reflexión (Γ) en el plano de calibración.</p>
            <ol><li>Definir el rango de frecuencia y el número de puntos.</li><li>Calibrar en el extremo del cable con abierto, corto y carga (OSL).</li><li>Conectar la antena, alejada de objetos y de la mano.</li><li>Leer S₁₁, ROE e impedancia; ajustar la longitud si la resonancia no cae en la frecuencia buscada.</li><li>Exportar el archivo .s1p.</li></ol>
            <button type="button" onClick={() => go('impedancias')}>Cargar un .s1p en adaptación</button></div></div>
      </Panel>
    </div>
  )
}
