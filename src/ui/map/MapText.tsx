import { lineOffset, type LabelKind, type MapLabel } from './labels.ts'
import { MAP_INK } from './palette.ts'

const KIND_STYLE = {
  port: { fill: MAP_INK.brown, halo: MAP_INK.paper, haloWidth: 3 },
  capital: { fill: MAP_INK.brown, halo: MAP_INK.paper, haloWidth: 2.2 },
  state: { fill: MAP_INK.brown, halo: MAP_INK.paper, haloWidth: 2.5 },
  sea: { fill: '#3e5d66', halo: MAP_INK.sea, haloWidth: 2.5 },
  mountain: { fill: '#6b4524', halo: MAP_INK.paper, haloWidth: 2.2 },
  people: { fill: '#6b4524', halo: MAP_INK.paper, haloWidth: 2 },
} as const satisfies Record<LabelKind, { fill: string; halo: string; haloWidth: number }>

/** `clickable` lets the text receive the pointer, as a port's name does. */
type MapTextProps = { label: MapLabel; bold?: boolean; clickable?: boolean }

/** One label, set in the map's serif with a halo so it reads over relief and borders. */
export const MapText = ({ label, bold = false, clickable = false }: MapTextProps) => {
  const { fill, halo, haloWidth } = KIND_STYLE[label.kind]
  const { x, y } = label.at
  return (
    <text
      x={x}
      y={y}
      transform={label.rotate ? `rotate(${label.rotate} ${x} ${y})` : undefined}
      textAnchor={label.anchor}
      fontSize={label.fontSize}
      fontStyle={label.italic ? 'italic' : undefined}
      fontWeight={bold ? 700 : undefined}
      letterSpacing={label.letterSpacing || undefined}
      fill={fill}
      stroke={halo}
      strokeWidth={haloWidth}
      strokeLinejoin="round"
      paintOrder="stroke"
      pointerEvents={clickable ? undefined : 'none'}
    >
      {label.lines.map((line, index) => (
        <tspan key={line} x={x} dy={index === 0 ? 0 : lineOffset(label, 1)}>
          {line}
        </tspan>
      ))}
    </text>
  )
}
