export type ParticleScript = {
  mount: (root: HTMLElement) => void | (() => void);
};
export declare const particleScriptsCss: Record<
  string,
  () => Promise<ParticleScript>
>;
