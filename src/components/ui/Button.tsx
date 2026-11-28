import type { ComponentPropsWithoutRef } from 'react'

type ButtonProps = {
  variant?: 'primary' | 'secondary'
} & (
  | (ComponentPropsWithoutRef<'button'> & { href?: never })
  | (ComponentPropsWithoutRef<'a'> & { href: string })
)

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonProps) {
  const classes = className ? `ui-button ${className}` : 'ui-button'

  if (props.href !== undefined) {
    return <a {...props} className={classes} data-variant={variant} />
  }

  return (
    <button
      type="button"
      {...props}
      className={classes}
      data-variant={variant}
    />
  )
}
