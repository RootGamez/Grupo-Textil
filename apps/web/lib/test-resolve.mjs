import { register } from "node:module";

const HOOK = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (error) {
    const isRelative = specifier.startsWith(".");
    const hasExtension = /[.][cm]?[jt]s$/.test(specifier);
    if (isRelative && !hasExtension) return next(specifier + ".ts", context);
    throw error;
  }
}
`;

register(`data:text/javascript,${encodeURIComponent(HOOK)}`);
