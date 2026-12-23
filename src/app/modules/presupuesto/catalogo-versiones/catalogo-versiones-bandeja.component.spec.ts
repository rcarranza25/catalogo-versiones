import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { PROCESO_ASIGNACION, PROCESO_FORMULACION, PROCESO_PROGRAMACION_PMP, PROCESO_PROGRAMACION_UE } from './catalogo-versiones-demo.data';
import { CatalogoVersionesBandejaComponent } from './catalogo-versiones-bandeja.component';

const FILTERS_STORAGE_KEY = 'siaf.catalogo-versiones.filters.v1';

describe('CatalogoVersionesBandejaComponent', () => {
  it('no permite editar condiciones de una versión inactiva', async () => {
    const fixture = await TestBed.configureTestingModule({ imports: [CatalogoVersionesBandejaComponent], providers: [provideRouter([])] }).createComponent(CatalogoVersionesBandejaComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const row = { ...component.rows()[0], estado: 'Inactivo' };
    expect(component.puedeEditarCondiciones(row)).toBeFalse();
  });

  it('delimita los grupos de propiedades y vigencia exclusivamente en ambas filas del encabezado', async () => {
    const fixture = await TestBed.configureTestingModule({
      imports: [CatalogoVersionesBandejaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).createComponent(CatalogoVersionesBandejaComponent);
    fixture.detectChanges();

    const grid = fixture.nativeElement.querySelector('.versiones-grid') as HTMLTableElement;
    expect(grid.querySelector('th.cabecera-propiedades-grupo')).not.toBeNull();
    expect(grid.querySelectorAll('th.cabecera-propiedades-inicio').length).toBe(1);
    expect(grid.querySelector('th.cabecera-vigencia-grupo')).not.toBeNull();
    expect(grid.querySelector('th.cabecera-vigencia-grupo')?.textContent).toContain('Estado de versión');
    expect(component.seccionesColumnas.some(seccion => seccion.label === 'Estado de versión')).toBeTrue();
    expect(grid.querySelectorAll('th.cabecera-vigencia-inicio').length).toBe(1);
    expect(grid.querySelector('th.cabecera-acciones-separador')).not.toBeNull();
    expect(grid.querySelectorAll('tbody .cabecera-propiedades-inicio, tbody .cabecera-vigencia-inicio, tbody .cabecera-acciones-separador').length).toBe(0);
    const propiedad = grid.querySelector('thead tr:nth-child(2) th.cabecera-propiedades-inicio');
    const checkbox = grid.querySelector('tbody td.condicion-divider-inicio > div');
    expect(propiedad?.className).toContain('text-center');
    expect(checkbox?.className).toContain('justify-center');
  });

  it('reserva ancho suficiente para Código y Registro del Pliego sin truncar sus cabeceras', async () => {
    const fixture = await TestBed.configureTestingModule({
      imports: [CatalogoVersionesBandejaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).createComponent(CatalogoVersionesBandejaComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const headers = [...fixture.nativeElement.querySelectorAll('.versiones-grid th')] as HTMLTableCellElement[];
    const codigo = headers.find(header => header.textContent?.trim() === 'Código');
    const pliego = headers.find(header => header.textContent?.trim() === 'Registro del Pliego');

    expect(component.anchoColumnaPropiedadPx('pliego')).toBe(120);
    expect(codigo?.querySelector('span')?.className).not.toContain('truncate');
    expect(pliego?.querySelector('span')?.className).not.toContain('truncate');
  });

  it('fija Año, Proceso, Código y Nombre con desplazamientos acumulados', async () => {
    const component = await crearComponente();

    expect(component.desplazamientoColumnaFija('anio')).toBe(0);
    expect(component.desplazamientoColumnaFija('proceso')).toBe(58);
    expect(component.desplazamientoColumnaFija('codigo')).toBe(343);
    expect(component.desplazamientoColumnaFija('nombre')).toBe(411);
  });

  it('reserva 104 px para la columna fija de accionables en lectura y edición', async () => {
    const fixture = await TestBed.configureTestingModule({
      imports: [CatalogoVersionesBandejaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).createComponent(CatalogoVersionesBandejaComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    const grid = fixture.nativeElement.querySelector('.versiones-grid') as HTMLTableElement;
    const actionsColumn = grid.querySelector('colgroup col:last-child') as HTMLTableColElement;
    const actionsHeader = grid.querySelector('th.acciones-versiones-fija') as HTMLTableCellElement;

    expect(component.anchoColumnaAccionesPx).toBe(104);
    expect(actionsColumn.style.width).toBe('104px');
    expect(actionsHeader.style.width).toBe('104px');
  });
  beforeEach(() => {
    sessionStorage.clear();
    history.replaceState({}, '', '/');
  });

  async function crearComponente() {
    await TestBed.configureTestingModule({
      imports: [CatalogoVersionesBandejaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(CatalogoVersionesBandejaComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('inicia la demo con APM, Año 2027 y Estado Activo', async () => {
    const component = await crearComponente();

    expect(component.anio()).toBe('2027');
    expect(component.estado()).toBe('Activo');
    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
    expect(component.filtrosAplicados()).toContain(`Proceso: ${PROCESO_ASIGNACION}`);
    expect(component.persistedFilteredRows()).toHaveSize(4);
    component.abrirFiltros();
    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
  });

  it('reinicia demo restaurando APM como filtro inicial', async () => {
    const component = await crearComponente();
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    component.aplicarFiltros();

    component.confirmarReinicioDemo();

    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
    expect(component.persistedFilteredRows()).toHaveSize(4);
    expect(sessionStorage.getItem(FILTERS_STORAGE_KEY)).toBeNull();
  });

  it('muestra únicamente los tres procesos de último nivel en el filtro Proceso', async () => {
    const component = await crearComponente();

    expect(component.opcionesProceso.map(opcion => opcion.value)).toEqual([
      '',
      PROCESO_ASIGNACION,
      PROCESO_PROGRAMACION_UE,
      PROCESO_FORMULACION,
    ]);
    expect(component.opcionesProceso.some(opcion => opcion.value === PROCESO_PROGRAMACION_PMP)).toBeFalse();
  });

  it('normaliza un filtro persistido del proceso padre hacia Todos', async () => {
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({
      anio: '2027', proceso: PROCESO_PROGRAMACION_PMP, codigo: '', nombre: '', estado: 'Activo',
      editable: '', pliego: '', vigente: '', oficial: '', definitiva: '', disponible: '',
    }));

    const component = await crearComponente();

    expect(component.procesoAplicado()).toBe('');
    expect(component.procesoFiltro()).toBe('');
    expect(JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY)!).proceso).toBe('');
  });

  it('mantiene Proceso y Estado como borradores hasta aplicar la búsqueda', async () => {
    const component = await crearComponente();
    const filasAntes = component.persistedFilteredRows().map(row => row.id);
    const tagsAntes = component.filtrosActivos().map(filtro => filtro.label);

    component.abrirFiltros();
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    component.estadoFiltro.set('Inactivo');

    expect(component.persistedFilteredRows().map(row => row.id)).toEqual(filasAntes);
    expect(component.filtrosActivos().map(filtro => filtro.label)).toEqual(tagsAntes);

    component.aplicarFiltros();

    expect(component.procesoAplicado()).toBe(PROCESO_PROGRAMACION_UE);
    expect(component.estado()).toBe('Inactivo');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toContain('Estado: Inactivo');
  });

  it('descarta el borrador de Búsqueda al cancelar o cerrar el panel', async () => {
    const component = await crearComponente();

    component.abrirFiltros();
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    component.estadoFiltro.set('Inactivo');
    component.descartarCambiosFiltros();

    expect(component.filtrosPanelAbierto()).toBeFalse();
    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
    expect(component.estadoFiltro()).toBe('Activo');
    expect(component.procesoAplicado()).toBe(PROCESO_ASIGNACION);
    expect(component.estado()).toBe('Activo');

    component.abrirFiltros();
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    component.cerrarFiltros();

    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
    expect(component.procesoAplicado()).toBe(PROCESO_ASIGNACION);
  });

  it('acepta solo dígitos en Código y no aplica el borrador hasta confirmar la búsqueda', async () => {
    const component = await crearComponente();
    const tagsAntes = component.filtrosActivos().map(filtro => filtro.label);

    component.abrirFiltros();
    component.cambiarCodigoFiltro('ABC123');
    expect(component.codigoFiltro()).toBe('123');
    component.cambiarCodigoFiltro('A-0 2.7');
    expect(component.codigoFiltro()).toBe('027');
    component.cambiarCodigoFiltro('027');
    expect(component.codigoFiltro()).toBe('027');
    component.cambiarNombreFiltro('versión actualizada');

    expect(component.nombreFiltro()).toBe('versión actualizada');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toEqual(tagsAntes);

    component.aplicarFiltros();

    expect(component.codigoAplicado()).toBe('027');
    expect(component.nombreAplicado()).toBe('versión actualizada');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toContain('Código: 027');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toContain('Nombre: versión actualizada');
    expect(component.persistedFilteredRows()).toHaveSize(0);
  });

  it('permite retirar chips individuales y borrar los filtros aplicados', async () => {
    const component = await crearComponente();

    expect(component.filtrosActivos().map(filtro => filtro.label)).toEqual([
      'Año: 2027',
      'Proceso: Programación Multianual Presupuestaria (DGPP – MEF) - APM',
      'Estado: Activo',
    ]);
    component.quitarFiltroAplicado('proceso');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toEqual(['Año: 2027', 'Estado: Activo']);

    component.borrarFiltrosAplicados();
    expect(component.filtrosActivos()).toEqual([]);
    expect(component.anio()).toBe('');
    expect(component.estado()).toBe('');
  });

  it('retira Estado sin restablecer Activo y sincroniza la grilla con el panel', async () => {
    const component = await crearComponente();
    component.rows.update(rows => rows.map(row => row.codigo === '3' ? { ...row, estado: 'Inactivo' } : row));

    expect(component.persistedFilteredRows().map(row => row.codigo)).not.toContain('3');
    component.pagina.set(2);

    component.quitarFiltroAplicado('estado');

    expect(component.estado()).toBe('');
    expect(component.estadoFiltro()).toBe('');
    expect(component.pagina()).toBe(1);
    expect(component.persistedFilteredRows().map(row => row.codigo)).toContain('3');

    component.abrirFiltros();
    expect(component.estadoFiltro()).toBe('');
  });

  it('retira una propiedad sin reponer un criterio predeterminado', async () => {
    const component = await crearComponente();
    component.rows.update(rows => rows.map(row => row.codigo === '3' ? { ...row, vigente: true } : row));
    component.vigenteFiltro.set('true');
    component.aplicarFiltros();

    expect(component.persistedFilteredRows().map(row => row.codigo)).toEqual(['3']);

    component.quitarFiltroAplicado('vigente');

    expect(component.vigenteAplicado()).toBe('');
    expect(component.vigenteFiltro()).toBe('');
    expect(component.persistedFilteredRows()).toHaveSize(4);
  });

  it('distingue Todos de una propiedad sin selección y conserva su tag', async () => {
    const component = await crearComponente();

    expect(component.opcionesCondicion[0]).toEqual({ label: 'TODOS', value: 'todos' });
    component.vigenteFiltro.set('todos');
    component.aplicarFiltros();

    expect(component.vigenteAplicado()).toBe('todos');
    expect(component.vigenteFiltro()).toBe('todos');
    expect(component.filtrosActivos().map(filtro => filtro.label)).toContain('Vigente: TODOS');
    expect(component.persistedFilteredRows()).toHaveSize(4);

    component.quitarFiltroAplicado('vigente');

    expect(component.vigenteAplicado()).toBe('');
    expect(component.vigenteFiltro()).toBe('');
    expect(component.filtrosActivos().map(filtro => filtro.label)).not.toContain('Vigente: TODOS');
  });

  it('ofrece Todos explícito para Año, Proceso y todas las propiedades', async () => {
    const component = await crearComponente();

    expect(component.opcionesAnio()[0]).toEqual({ label: 'TODOS', value: 'todos' });
    expect(component.opcionesProceso[0]).toEqual({ label: 'TODOS', value: 'todos' });
    expect(component.opcionesCondicion[0]).toEqual({ label: 'TODOS', value: 'todos' });

    component.anioFiltro.set('todos');
    component.cambiarProcesoFiltro('todos');
    component.editableFiltro.set('todos');
    component.pliegoFiltro.set('todos');
    component.vigenteFiltro.set('todos');
    component.oficialFiltro.set('todos');
    component.definitivaFiltro.set('todos');
    component.disponibleFiltro.set('todos');
    component.aplicarFiltros();

    expect(component.persistedFilteredRows()).toHaveSize(4);
    expect(component.filtrosActivos().map(filtro => filtro.label)).toEqual(jasmine.arrayContaining([
      'Año: TODOS', 'Proceso: TODOS', 'Editable: TODOS', 'Registro del Pliego: TODOS',
      'Vigente: TODOS', 'Oficial: TODOS', 'Definitiva: TODOS', 'Disponible: TODOS',
    ]));
  });

  it('sincroniza todos los filtros al retirar individualmente sus tags', async () => {
    const component = await crearComponente();
    const casos = [
      { key: 'anio' as const, aplicar: () => { component.anio.set('2028'); component.anioFiltro.set('2028'); }, aplicado: () => component.anio(), borrador: () => component.anioFiltro() },
      { key: 'proceso' as const, aplicar: () => { component.procesoAplicado.set(PROCESO_PROGRAMACION_UE); component.procesoFiltro.set(PROCESO_PROGRAMACION_UE); }, aplicado: () => component.procesoAplicado(), borrador: () => component.procesoFiltro() },
      { key: 'codigo' as const, aplicar: () => { component.codigoAplicado.set('027'); component.codigoFiltro.set('027'); }, aplicado: () => component.codigoAplicado(), borrador: () => component.codigoFiltro() },
      { key: 'nombre' as const, aplicar: () => { component.nombreAplicado.set('Versión'); component.nombreFiltro.set('Versión'); }, aplicado: () => component.nombreAplicado(), borrador: () => component.nombreFiltro() },
      { key: 'estado' as const, aplicar: () => { component.estado.set('Inactivo'); component.estadoFiltro.set('Inactivo'); }, aplicado: () => component.estado(), borrador: () => component.estadoFiltro() },
      { key: 'editable' as const, aplicar: () => { component.editableAplicado.set('true'); component.editableFiltro.set('true'); }, aplicado: () => component.editableAplicado(), borrador: () => component.editableFiltro() },
      { key: 'pliego' as const, aplicar: () => { component.pliegoAplicado.set('true'); component.pliegoFiltro.set('true'); }, aplicado: () => component.pliegoAplicado(), borrador: () => component.pliegoFiltro() },
      { key: 'vigente' as const, aplicar: () => { component.vigenteAplicado.set('true'); component.vigenteFiltro.set('true'); }, aplicado: () => component.vigenteAplicado(), borrador: () => component.vigenteFiltro() },
      { key: 'oficial' as const, aplicar: () => { component.oficialAplicado.set('true'); component.oficialFiltro.set('true'); }, aplicado: () => component.oficialAplicado(), borrador: () => component.oficialFiltro() },
      { key: 'definitiva' as const, aplicar: () => { component.definitivaAplicado.set('true'); component.definitivaFiltro.set('true'); }, aplicado: () => component.definitivaAplicado(), borrador: () => component.definitivaFiltro() },
      { key: 'disponible' as const, aplicar: () => { component.disponibleAplicado.set('true'); component.disponibleFiltro.set('true'); }, aplicado: () => component.disponibleAplicado(), borrador: () => component.disponibleFiltro() },
    ];

    for (const caso of casos) {
      caso.aplicar();
      component.quitarFiltroAplicado(caso.key);
      expect(caso.aplicado()).withContext(`aplicado: ${caso.key}`).toBe('');
      expect(caso.borrador()).withContext(`panel: ${caso.key}`).toBe('');
    }
  });

  it('normaliza procesos y vínculos persistidos con las denominaciones anteriores', async () => {
    const procesoAnterior = 'M02.1.9.1 Asignación Presupuestaria Multianual';
    const vinculadaAnterior = 'M02.1.9.2 Programación Multianual Pliego - UE';
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify(Array.from({ length: 4 }, (_, index) => ({
      id: index + 1, anio: '2027', proceso: procesoAnterior, codigo: String(index + 1), nombre: `Versión ${index + 1}`,
      descripcion: 'Registro persistido.', editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
      ...(index === 0 ? { vinculada: { anio: '2027', proceso: vinculadaAnterior, codigo: '1', nombre: 'Versión vinculada' } } : {}),
    }))));
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({ anio: '2027', proceso: 'M02.1.10 Formulación y Aprobación del Presupuesto', codigo: '', nombre: '', estado: 'Activo', editable: '', pliego: '', vigente: '', oficial: '', definitiva: '', disponible: '' }));

    const component = await crearComponente();

    expect(component.rows()[0].proceso).toBe(PROCESO_ASIGNACION);
    expect(component.rows()[0].vinculada?.proceso).toBe(PROCESO_PROGRAMACION_UE);
    expect(component.procesoFiltro()).toBe(PROCESO_FORMULACION);
  });

  it('muestra una reactivación persistida como activa, con nueva fecha desde y sin fecha hasta', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify(Array.from({ length: 4 }, (_, index) => ({
      id: index + 1, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: String(index + 1), nombre: `Versión ${index + 1}`,
      descripcion: 'Registro persistido.', editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '05/07/2026', hasta: index === 1 ? '14/11/2026' : '-', auditadoEn: '14/11/2026 08:00',
    }))));

    const component = await crearComponente();
    const reactivada = component.rows().find(row => row.id === 2)!;

    expect(reactivada.estado).toBe('Activo');
    expect(reactivada.desde).toBe('14/11/2026');
    expect(reactivada.hasta).toBe('-');
  });

  it('aplica el proceso de una alta exitosa, reemplaza el anterior y conserva los demás filtros', async () => {
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({
      anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '', nombre: '', estado: 'Activo',
      editable: '', pliego: '', vigente: '', oficial: '', definitiva: '', disponible: '',
    }));
    history.replaceState({
      edicionVersion: false,
      registroVersion: {
        id: 99, anio: '2028', proceso: PROCESO_PROGRAMACION_UE, codigo: '1', nombre: 'Nueva versión UE', descripcion: 'Registro creado correctamente.',
        editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
      },
    }, '', '/');

    const component = await crearComponente();

    expect(component.procesoFiltro()).toBe(PROCESO_PROGRAMACION_UE);
    expect(component.anio()).toBe('2028');
    expect(component.opcionesAnio().map(opcion => opcion.value)).toEqual(['2027', '2028']);
    expect(component.filtrosAplicados()).toContain(`Proceso: ${PROCESO_PROGRAMACION_UE}`);
    expect(component.persistedFilteredRows().map(row => row.id)).toEqual([99]);
    expect(component.pagina()).toBe(1);
    expect(JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY)!).proceso).toBe(PROCESO_PROGRAMACION_UE);
    expect(JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY)!).anio).toBe('2028');

    component.abrirFiltros();
    component.anioFiltro.set('2027');
    component.cambiarProcesoFiltro('');
    component.aplicarFiltros();
    expect(component.persistedFilteredRows()).toHaveSize(4);

    component.abrirFiltros();
    component.anioFiltro.set('2028');
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    component.aplicarFiltros();
    expect(component.persistedFilteredRows().map(row => row.id)).toEqual([99]);
  });

  it('muestra las versiones APM al volver de una alta APM y precarga el panel con ese proceso', async () => {
    history.replaceState({
      edicionVersion: false,
      registroVersion: {
        id: 100, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Nueva versión APM', descripcion: 'Registro APM creado correctamente.',
        editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
      },
    }, '', '/');

    const component = await crearComponente();

    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
    expect(component.filtrosAplicados()).toContain(`Proceso: ${PROCESO_ASIGNACION}`);
    expect(component.persistedFilteredRows()).toHaveSize(5);
    component.abrirFiltros();
    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
  });

  it('no reemplaza el proceso filtrado al volver de una edición', async () => {
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({
      anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '', nombre: '', estado: 'Activo',
      editable: '', pliego: '', vigente: '', oficial: '', definitiva: '', disponible: '',
    }));
    history.replaceState({
      edicionVersion: true,
      registroVersion: {
        id: 1, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '1', nombre: 'Versión actualizada', descripcion: 'Registro editado.',
        editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
      },
    }, '', '/');

    const component = await crearComponente();

    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);
  });

  it('normaliza también cualquier versión devuelta por el formulario, sin depender de su código', async () => {
    history.replaceState({
      edicionVersion: true,
      registroVersion: {
        id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Versión reactivada', descripcion: 'Registro devuelto por edición.',
        editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '05/07/2026', hasta: '14/11/2026', auditadoEn: '14/11/2026 08:00',
      },
    }, '', '/');

    const component = await crearComponente();
    const reactivada = component.rows().find(row => row.id === 2)!;

    expect(reactivada.desde).toBe('14/11/2026');
    expect(reactivada.hasta).toBe('-');
  });

  it('bloquea los controles de la bandeja mientras edita condiciones y los libera al cancelar', async () => {
    const component = await crearComponente();
    const row = component.rows()[0];
    component.alternarEdicionCondiciones(row, new MouseEvent('click'));

    expect(component.condicionesEnEdicion()).toBeTrue();
    expect(component.filtrosPanelAbierto()).toBeFalse();
    const paginaInicial = component.pagina();
    component.abrirFiltros();
    component.cambiarPagina(1);
    component.cambiarProcesoFiltro(PROCESO_PROGRAMACION_UE);
    expect(component.filtrosPanelAbierto()).toBeFalse();
    expect(component.pagina()).toBe(paginaInicial);
    expect(component.procesoFiltro()).toBe(PROCESO_ASIGNACION);

    component.confirmarCancelacionCondiciones();
    expect(component.condicionesEnEdicion()).toBeFalse();
    expect(component.rows()[0].vigente).toBeFalse();
  });

  it('permite editar propiedades en una sola fila a la vez', async () => {
    const component = await crearComponente();
    const [primera, segunda] = component.rows();

    component.alternarEdicionCondiciones(primera, new MouseEvent('click'));
    component.alternarEdicionCondiciones(segunda, new MouseEvent('click'));

    expect(component.esEdicionCondiciones(primera.id)).toBeTrue();
    expect(component.esEdicionCondiciones(segunda.id)).toBeFalse();
    expect(component.puedeEditarCondiciones(segunda)).toBeFalse();
  });

  it('impide la incompatibilidad Editable con Disponible, Oficial y Definitiva en ambos sentidos', async () => {
    const component = await crearComponente();
    const row = component.rows()[0];
    const evento = (checked: boolean) => ({ target: { checked }, stopPropagation: () => undefined } as unknown as Event);
    component.alternarEdicionCondiciones(row, new MouseEvent('click'));

    component.borradorCondiciones.set({ ...row, editable: false, disponible: true });
    component.actualizarCondicionDeFila(row, 'editable', evento(true));
    expect(component.borradorCondiciones()?.editable).toBeFalse();
    expect(component.borradorCondiciones()?.disponible).toBeTrue();
    expect(component.errorCondiciones()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');
    component.cerrarErrorCondiciones();
    expect(component.errorCondiciones()).toBe('');
    expect(component.esEdicionCondiciones(row.id)).toBeTrue();
    expect(component.borradorCondiciones()?.disponible).toBeTrue();
    component.actualizarCondicionDeFila(row, 'editable', evento(true));
    expect(component.errorCondiciones()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');

    component.borradorCondiciones.set({ ...row, editable: true, disponible: false, oficial: false, definitiva: false });
    component.actualizarCondicionDeFila(row, 'oficial', evento(true));
    expect(component.borradorCondiciones()?.editable).toBeTrue();
    expect(component.borradorCondiciones()?.oficial).toBeFalse();
    expect(component.errorCondiciones()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');

    component.borradorCondiciones.set({ ...row, editable: false, oficial: true, definitiva: true, disponible: true });
    expect(component.errorCondiciones()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');
    expect(component.borradorCondiciones()?.oficial).toBeTrue();
    expect(component.borradorCondiciones()?.definitiva).toBeTrue();
    expect(component.borradorCondiciones()?.disponible).toBeTrue();
  });

  it('mantiene el bloqueo tras una validación fallida y lo libera al grabar', async () => {
    const component = await crearComponente();
    const row = component.rows()[0];
    component.alternarEdicionCondiciones(row, new MouseEvent('click'));
    component.borradorCondiciones.set({ ...row, editable: true, disponible: true });
    component.confirmarGrabacionCondiciones();

    expect(component.condicionesEnEdicion()).toBeTrue();
    expect(component.errorCondiciones()).toContain('Disponible');

    component.borradorCondiciones.set({ ...row, vigente: true });
    component.confirmarGrabacionCondiciones();
    expect(component.condicionesEnEdicion()).toBeFalse();
    expect(component.rows()[0].vigente).toBeTrue();
  });
});
