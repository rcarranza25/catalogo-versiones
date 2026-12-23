import {
  PROCESO_ASIGNACION,
  normalizarProcesoDemo,
  presentarCodigoNombre,
  presentarDatoVersion,
  presentarProcesoVersion,
} from './catalogo-versiones-demo.data';

describe('presentación de datos del Catálogo de Versiones', () => {
  it('muestra código y nombre con punto, espacio y mayúsculas sin modificar el código', () => {
    expect(presentarCodigoNombre('02.01.02.01.01', 'Programación Multianual Presupuestaria'))
      .toBe('02.01.02.01.01. PROGRAMACIÓN MULTIANUAL PRESUPUESTARIA');
  });

  it('transforma un proceso persistido solo para su presentación', () => {
    expect(presentarProcesoVersion(PROCESO_ASIGNACION))
      .toBe('02.01.02.01.01. PROGRAMACIÓN MULTIANUAL PRESUPUESTARIA (DGPP – MEF) - APM');
    expect(PROCESO_ASIGNACION).toBe('02.01.02.01.01 Programación Multianual Presupuestaria (DGPP – MEF) - APM');
  });

  it('presenta textos en mayúsculas sin transformar valores numéricos', () => {
    expect(presentarDatoVersion('Versión inicial')).toBe('VERSIÓN INICIAL');
    expect(presentarDatoVersion(2027)).toBe('2027');
  });

  it('migra códigos persistidos retirando exclusivamente el prefijo M', () => {
    expect(normalizarProcesoDemo('M02.01.02.01.01 Programación Multianual Presupuestaria (DGPP – MEF) - APM'))
      .toBe(PROCESO_ASIGNACION);
  });
});
