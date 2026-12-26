import { Figure } from '../people/Person.tsx'
import { RESIDENT_LOOKS } from './islandLooks.ts'
import { useIsGone } from './whoIsLeft.ts'

/** A room with somebody in it, over the building's picture. */
export const RoomPicture = ({ art, who }: { art: string; who: keyof typeof RESIDENT_LOOKS }) => {
  const isGone = useIsGone(who)
  return (
    <div
      className="relative h-full w-full overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: `url("${art}")` }}
    >
      {!isGone && (
        <Figure
          look={RESIDENT_LOOKS[who]}
          className="absolute top-1 left-[24%] w-32 -translate-x-1/2 sm:w-56 lg:top-auto lg:-bottom-8 lg:w-72 short:top-auto! short:-bottom-6! short:w-48!"
        />
      )}
    </div>
  )
}
