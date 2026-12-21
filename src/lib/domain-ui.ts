export const STATES = ['galpao', 'reservado', 'rua', 'atrasado', 'oficina'] as const;
export type State = (typeof STATES)[number];
