# Antenna Lab

Laboratorio virtual de antenas lineales: dipolo en el espacio libre y monopolo sobre plano conductor perfecto e infinito.

Teoría de Campos Electromagnéticos, semana 14. Ingeniería Electrónica y Telecomunicaciones, Universidad Nacional de Piura.

Integrantes: Canales More, Allison; Castillo Chapa, Jose; Pozo Requena, Benjamín; Salazar Sandoval, Franco; Vargas Sarango, Angel.
Docente: Ing. Julio Sergio Adolfo Ancajima Mauriola.

## Publicar en Internet

El sitio es estático: no necesita servidor, base de datos ni variables de entorno.

### Opción A: Netlify Drop (sin instalar nada)

1. Descomprima `antenna-lab-sitio.zip`.
2. Entre a https://app.netlify.com/drop con una cuenta gratuita.
3. Arrastre la carpeta descomprimida. Netlify entrega una dirección HTTPS pública.

### Opción B: GitHub Pages

1. Cree un repositorio y suba el contenido de esta carpeta a la rama `main`, incluida la carpeta oculta `.github`.
2. En el repositorio, abra Settings, Pages y elija "GitHub Actions" como origen.
3. En la pestaña Actions, ejecute "Publicar en GitHub Pages". La dirección será `https://USUARIO.github.io/REPOSITORIO/`.

### Opción C: Vercel, Netlify o Cloudflare Pages desde GitHub

Importe el repositorio. Comando de compilación: `npm run build`. Carpeta de salida: `dist`. Node 22.

## Desarrollo

    npm install
    npm run dev      # servidor local
    npm test         # validación numérica
    npm run build    # genera dist/

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/physics` | Ecuaciones, integración numérica, impedancias, lector .s1p y casos de validación. No depende de la interfaz. |
| `src/three` | Escena 3D y mapas de color |
| `src/components` | Controles, gráficas, visor y carta de Smith |
| `src/pages` | Los 12 módulos |
| `src/state` | Estado compartido y guardado local |
| `tests` | Pruebas del motor de cálculo |

Los nombres del equipo y del curso están en `src/config.ts`.

## Alcance

Modelo analítico de conductor delgado con corriente sinusoidal. No es un solucionador de onda completa. Las hipótesis, limitaciones y referencias están en el módulo 12.
