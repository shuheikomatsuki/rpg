export type TemplateParams = Readonly<Record<string, string | number>>;

const placeholder = /\{([a-z]+)\}/gu;

export function placeholdersOf(template: string): string[] {
  return [...template.matchAll(placeholder)].map((m) => m[1] ?? '');
}

export function fillTemplate(template: string, params: TemplateParams): string {
  return template.replace(placeholder, (whole, key: string) => {
    const value = params[key];
    return value === undefined ? whole : String(value);
  });
}
