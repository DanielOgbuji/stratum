interface StratumWordmarkProps {
  className?: string
}

export function StratumWordmark({ className }: Readonly<StratumWordmarkProps>) {
  return (
    <span className={className}>
      <img
        src="/icons/wordmark-light.svg"
        alt="Stratum"
        className="h-12 w-auto dark:hidden"
      />
      <img
        src="/icons/wordmark-dark.svg"
        alt="Stratum"
        className="hidden h-12 w-auto dark:block"
      />
    </span>
  )
}
