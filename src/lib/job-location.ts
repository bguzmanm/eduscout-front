/**
 * Normalización de los datos de ubicación/jornada que publican las fuentes.
 * Los adapters guardan texto libre ("Sede Melipilla Diurno", "Campus Lo
 * Contador", "Mixta (Teletrabajo + Presencial)") y el JSON-LD necesita valores
 * que Google entienda. Aquí no se inventa nada: solo se limpia y traduce lo
 * que la fuente ya trae.
 */

/** Valores de `employmentType` aceptados por schema.org (JobPosting). */
export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACTOR'
  | 'TEMPORARY'
  | 'INTERN'
  | 'VOLUNTEER'
  | 'PER_DIEM'
  | 'OTHER';

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * "Jornada Completa" → FULL_TIME; "Por Horas" → PER_DIEM; "Práctica" → INTERN.
 * Los valores que describen modalidad (Teletrabajo, Mixta) o que la fuente
 * declara como no especificados se informan como OTHER, que es un valor válido
 * de schema.org cuando no calza con ninguna categoría estándar.
 */
export function toEmploymentType(
  jobType: string | null,
): EmploymentType | undefined {
  if (!jobType) return undefined;
  const value = fold(jobType);

  if (/\bpor horas\b/.test(value)) return 'PER_DIEM';
  if (
    /\b(part[\s-]?time|media jornada|jornada parcial|tiempo parcial)\b/.test(
      value,
    )
  ) {
    return 'PART_TIME';
  }
  if (/\b(1[01]|2[0-9]|3[0-9]|4[0-3])\s*horas\b/.test(value)) return 'PART_TIME';
  if (/\b(4[4-9]|5[0-9])\s*horas\b/.test(value)) return 'FULL_TIME';
  if (/\b(jornada completa|tiempo completo|full[\s-]?time)\b/.test(value)) {
    return 'FULL_TIME';
  }
  if (/\b(reemplazo|temporal|plazo fijo|transitori[oa])\b/.test(value)) {
    return 'TEMPORARY';
  }
  if (/\b(practica|internado|pasantia)\b/.test(value)) return 'INTERN';
  if (/\b(free[\s-]?lance|honorarios?|contratista|por proyecto)\b/.test(value)) {
    return 'CONTRACTOR';
  }
  return 'OTHER';
}

const REMOTE_LOCATION_RE =
  /^(a\s+distancia|remot[oa]?|teletrabajo|online|virtual)$/i;

/**
 * Teletrabajo puro. Los híbridos ("Mixta (Teletrabajo + Presencial)") se dejan
 * como presenciales para no declarar una oferta 100% remota cuando no lo es.
 */
export function isRemoteJob(
  location: string | null,
  jobType: string | null,
): boolean {
  const text = `${location ?? ''} ${jobType ?? ''}`;
  if (/mixt|h[ií]brid/i.test(text)) return false;
  return /teletrabajo|remot[oa]?\b|a\s+distancia|home\s*office/i.test(text);
}

/** Nombres de campus/sedes que no son una comuna ni una ciudad. */
const CAMPUS_ALIASES: Record<string, string> = {
  'casa central': 'Santiago',
  'lo contador': 'Providencia',
  oriente: 'Providencia',
  'plaza norte': 'Huechuraba',
  alameda: 'Santiago',
  'padre alonso de ovalle': 'Santiago',
  'alonso de ovalle': 'Santiago',
  'alonso de ovall': 'Santiago',
  'santiago de chile': 'Santiago',
  'santiago san joaquin': 'San Joaquín',
  'santiago vitacura': 'Vitacura',
};

/**
 * Solo se traducen cuando la fuente las publica como sede/campus: "San Carlos"
 * a secas es una comuna de Ñuble, pero "Sede San Carlos" de Duoc está en Las
 * Condes. Sin el prefijo no hay forma de distinguirlas.
 */
const PREFIXED_CAMPUS_ALIASES: Record<string, string> = {
  'san carlos': 'Las Condes',
};

/** Limpia prefijos de sede/campus y sufijos de jornada. */
function baseLocality(raw: string): string {
  return raw
    .split(',')[0]
    .split(/\s+o\s+/i)[0]
    .replace(/^\s*(sede|campus)\s+/i, '')
    .replace(/\s+jornadadiurna\b.*$/i, '')
    .replace(
      /\s+(?:jornada\s+)?(?:diurna?|diurno|vespertina?|vespertino)\b.*$/i,
      '',
    )
    .replace(/\s+diur\s+y\s+vesp\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Comuna o ciudad para `addressLocality`; `undefined` si es solo remoto. */
export function toAddressLocality(location: string | null): string | undefined {
  if (!location) return undefined;

  const trimmed = location.trim();
  if (REMOTE_LOCATION_RE.test(trimmed)) return undefined;

  const hadCampusPrefix = /^\s*(sede|campus)\s+/i.test(trimmed);
  const cleaned = baseLocality(trimmed);
  if (!cleaned) return undefined;

  const key = fold(cleaned);
  const alias =
    CAMPUS_ALIASES[key] ??
    (hadCampusPrefix ? PREFIXED_CAMPUS_ALIASES[key] : undefined);
  return alias ?? cleaned;
}

/**
 * `ubicacion.direccion` de trabajando.cl llega como
 * "Manuel Montt, Providencia, Chile": se quita el país y la comuna repetida
 * para dejar una calle reconocible como `streetAddress`.
 */
export function toStreetAddress(
  streetAddress: string | null,
): string | undefined {
  if (!streetAddress) return undefined;

  const parts = streetAddress
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1 && /^(chile|cl)$/i.test(parts[parts.length - 1])) {
    parts.pop();
  }
  if (parts.length > 1) parts.pop();

  return parts.join(', ').trim() || undefined;
}
