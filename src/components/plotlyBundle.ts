// Paquete de Plotly reducido a los tipos de gráfica que usa la aplicación.
import Plotly from 'plotly.js/lib/core'
import polar from 'plotly.js/lib/scatterpolar'
import heatmap from 'plotly.js/lib/heatmap'
Plotly.register([polar, heatmap])
export default Plotly
