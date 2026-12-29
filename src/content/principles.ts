export const principles = [
  {
    text: 'AI writes, and nothing counts until it is proven: tests and review before release.',
    evidence: 'Verify:',
  },
  {
    text: 'No agent reviews its own work: a separate reviewer gets only the ticket and the diff.',
    evidence: 'Review:',
  },
  {
    text: 'Nothing invented ships: a confirm gate blocks unverified content.',
    evidence: 'Gate:',
  },
] as const
