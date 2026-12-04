/** Someone as their avatar shows them: their photo if they added one, else their initial. */
export type Person = { name: string; initial: string; photo?: string };

/**
 * An avatar circle. `className` sizes and colours it (the `av` classes); a photo fills the circle
 * instead of the initial.
 */
export function Face({ person, className = "av", title }: { person: Person; className?: string; title?: string }) {
  return (
    <span className={`${className} overflow-hidden`} title={title}>
      {person.photo ? (
        // A small, already-cropped square from our own storage, so a plain img is right here.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.photo} alt="" className="size-full object-cover" draggable={false} />
      ) : (
        person.initial
      )}
    </span>
  );
}
