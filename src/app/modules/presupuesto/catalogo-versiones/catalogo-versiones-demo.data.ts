/**
 * Nombres canónicos del escenario de demostración de Configuración de Versiones.
 * La clave incluye año, proceso y código: el código no es único entre procesos.
 */
export type ProcesoVersionDemo = { id: string; codigo: string; nombre: string };

/** Catálogo único de procesos disponible para el registro y sus selectores. */
export const PROCESOS_VERSIONES_DEMO: ProcesoVersionDemo[] = [
  { id: 'pmp', codigo: '02.01.02.01', nombre: 'Programación Multianual Presupuestaria - PMP' },
  { id: 'apm', codigo: '02.01.02.01.01', nombre: 'Programación Multianual Presupuestaria (DGPP – MEF) - APM' },
  { id: 'pmp-ue', codigo: '02.01.02.01.02', nombre: 'Programación Multianual Presupuestal - Pliegos y UE' },
  { id: 'fap', codigo: '02.01.02.02.02', nombre: 'Formulación del Presupuesto Público (DGPP MEF)' },
];

const valorProceso = (id: ProcesoVersionDemo['id']): string => {
  const proceso = PROCESOS_VERSIONES_DEMO.find(item => item.id === id)!;
  return `${proceso.codigo} ${proceso.nombre}`;
};

export const PROCESO_ASIGNACION = valorProceso('apm');
export const PROCESO_PROGRAMACION_UE = valorProceso('pmp-ue');
export const PROCESO_FORMULACION = valorProceso('fap');
export const PROCESO_PROGRAMACION_PMP = valorProceso('pmp');

const PROCESOS_ANTERIORES: Record<string, string> = {
  'M02.1.9 Programación Multianual Presupuestaria': PROCESO_PROGRAMACION_PMP,
  'M02.1.9.1 Asignación Presupuestaria Multianual': PROCESO_ASIGNACION,
  'M02.1.9.2 Programación Multianual Pliego - UE': PROCESO_PROGRAMACION_UE,
  'M02.1.10 Formulación y Aprobación del Presupuesto': PROCESO_FORMULACION,
  'M02.1.10.1 Formulación del Presupuesto': PROCESO_FORMULACION,
};

/** Convierte valores persistidos de denominaciones y códigos anteriores al catálogo vigente. */
export function normalizarProcesoDemo(proceso: string): string {
  const denominacionNormalizada = PROCESOS_ANTERIORES[proceso] ?? proceso;
  // Las sesiones previas almacenaron la M como prefijo alfabético del código.
  // Solo se retira en la posición inicial, sin alterar ceros ni separadores.
  return denominacionNormalizada.replace(/^M(?=\d)/, '');
}

/**
 * Formato exclusivamente visual aprobado para código y denominación.
 *
 * No debe usarse como identificador ni persistirse: los valores internos del
 * catálogo siguen utilizando la forma histórica `código nombre` para no
 * afectar filtros, relaciones ni registros de sesión.
 */
export function presentarCodigoNombre(codigo: string | number, nombre: string): string {
  return `${codigo}. ${nombre}`.toLocaleUpperCase('es-PE');
}

/** Presenta un proceso persistido sin cambiar su valor interno. */
export function presentarProcesoVersion(proceso: string): string {
  const normalizado = normalizarProcesoDemo(proceso);
  const encontrado = PROCESOS_VERSIONES_DEMO.find(item => `${item.codigo} ${item.nombre}` === normalizado);
  if (encontrado) return presentarCodigoNombre(encontrado.codigo, encontrado.nombre);

  const coincidencia = normalizado.match(/^(\S+)\s+(.+)$/);
  return coincidencia
    ? presentarCodigoNombre(coincidencia[1], coincidencia[2])
    : normalizado.toLocaleUpperCase('es-PE');
}

/** Convierte solo texto presentado; no altera el valor almacenado. */
export function presentarDatoVersion(valor: string | number): string {
  return String(valor).toLocaleUpperCase('es-PE');
}
/** Año base del escenario; las pantallas del catálogo lo consumen desde aquí. */
export const ANIO_DEMO = '2027';

/** Fecha local de la operación, independiente del Año fiscal de la versión. */
export function fechaOperacionActual(): string {
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
}

const NOMBRES_DEMO: Record<string, string> = {
  [`${ANIO_DEMO}|${PROCESO_ASIGNACION}|1`]: 'Asignación Presupuestaria Multianual versión inicial',
  [`${ANIO_DEMO}|${PROCESO_ASIGNACION}|2`]: 'Asignación Presupuestaria Multianual versión actualizada',
  [`${ANIO_DEMO}|${PROCESO_ASIGNACION}|3`]: 'Asignación Presupuestaria Multianual versión actualizada por los Pliegos',
  [`${ANIO_DEMO}|${PROCESO_ASIGNACION}|4`]: 'Asignación Presupuestaria Multianual versión enviada a PCM',
};

export function nombreDemoVersion(anio: string, proceso: string, codigo: string): string | undefined {
  return NOMBRES_DEMO[`${anio}|${proceso}|${codigo}`];
}
