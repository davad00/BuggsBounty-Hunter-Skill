import access from './access.mjs';
import injection from './injection.mjs';
import protocol from './protocol.mjs';
import platform from './platform.mjs';
import emerging from './emerging.mjs';
import { RESEARCHED_AT, SOURCES } from './sources.mjs';

export const FAMILIES = [...access, ...injection, ...protocol, ...platform, ...emerging];
export { RESEARCHED_AT, SOURCES };
