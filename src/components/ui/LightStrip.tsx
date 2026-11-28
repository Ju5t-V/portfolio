export function LightStrip({ active = false }: { active?: boolean }) {
  return (
    <span className="ui-light-strip" data-active={active} aria-hidden="true" />
  )
}
