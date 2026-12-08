import { WEBSITE_COPY_FIELDS } from "./website-copy-fields";

export type WebsiteCopy = Readonly<Record<string, string>>;
export const MAX_WEBSITE_TEXT = 1200;
const fields = new Map<string, (typeof WEBSITE_COPY_FIELDS)[number]>(WEBSITE_COPY_FIELDS.map((field) => [field[0], field]));

export const websiteCopyField = (key: string) => fields.get(key);
export function websiteText(copy: WebsiteCopy | undefined, key: string): string {
  return copy && Object.hasOwn(copy, key) ? copy[key] : fields.get(key)?.[3] ?? "";
}
