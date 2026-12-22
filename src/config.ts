export const TEAM = [
  'Canales More, Allison',
  'Castillo Chapa, Jose',
  'Jara Tavara, Esteban',
  'Pozo Requena, Benjamín',
  'Salazar Sandoval, Franco',
  'Vargas Sarango, Angel',
]
export const TEACHER = 'Ing. Julio Sergio Adolfo Ancajima Mauriola'
export const COURSE = 'Teoría de Campos Electromagnéticos'
export const SCHOOL = 'Ingeniería Electrónica y Telecomunicaciones'
export const UNIVERSITY = 'Universidad Nacional de Piura'
export const UNIT = 'Semana 14: Diseño básico y parámetros de radiación de antenas'

export const MODULES = [
  { id: 'inicio', label: 'Inicio', group: 'General' },
  { id: 'fundamentos', label: 'Fundamentos electromagnéticos', group: 'General' },
  { id: 'geometria', label: 'Diseño y geometría', group: 'Simulación' },
  { id: 'simulador', label: 'Simulador 3D', group: 'Simulación' },
  { id: 'diagramas', label: 'Diagramas de radiación 2D', group: 'Simulación' },
  { id: 'parametros', label: 'Parámetros de radiación', group: 'Simulación' },
  { id: 'frecuencia', label: 'Análisis de frecuencia', group: 'Análisis' },
  { id: 'impedancias', label: 'Adaptación de impedancias', group: 'Análisis' },
  { id: 'comparador', label: 'Comparación de antenas', group: 'Análisis' },
  { id: 'laboratorio', label: 'Laboratorio virtual', group: 'Aplicación' },
  { id: 'aplicaciones', label: 'Aplicaciones reales', group: 'Aplicación' },
  { id: 'metodologia', label: 'Metodología y referencias', group: 'Aplicación' },
] as const
export type ModuleId = (typeof MODULES)[number]['id']
