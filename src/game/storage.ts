export interface SaveStore {
  read(): string | null;
  write(json: string): void;
}

export const memoryStore = (): SaveStore => {
  let saved: string | null = null;
  return {
    read: () => saved,
    write: (json) => {
      saved = json;
    },
  };
};
