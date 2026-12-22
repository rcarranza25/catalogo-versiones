import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { CatalogoVersionesRegistroComponent } from './catalogo-versiones-registro.component';
import { fechaOperacionActual, PROCESO_ASIGNACION, PROCESO_PROGRAMACION_PMP, PROCESO_PROGRAMACION_UE } from './catalogo-versiones-demo.data';

describe('CatalogoVersionesRegistroComponent', () => {
  beforeEach(() => { sessionStorage.clear(); history.replaceState({}, '', '/'); });

  async function crearComponente() {
    await TestBed.configureTestingModule({
      imports: [CatalogoVersionesRegistroComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(CatalogoVersionesRegistroComponent);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance, router: TestBed.inject(Router) };
  }

  it('inicia una alta con Vigente desmarcado', async () => {
    const { component } = await crearComponente();

    expect(component.esEdicion).toBeFalse();
    expect(component.vigente()).toBeFalse();
  });

  it('centra el content-body y agrupa los controles compactos mediante el layout responsive local', async () => {
    const { fixture } = await crearComponente();
    const elemento = fixture.nativeElement as HTMLElement;
    const articulo = elemento.querySelector('article');
    const contenido = elemento.querySelector('.formulario-contenido');
    const codigo = elemento.querySelector('siaf-input.formulario-codigo');
    const fechas = elemento.querySelectorAll('siaf-date-time-picker');

    expect(articulo?.className).toContain('w-full');
    expect(contenido?.className).toContain('formulario-contenido');
    expect(elemento.querySelector('.formulario-fila-superior')).not.toBeNull();
    expect(elemento.querySelector('.formulario-fila-datos')).not.toBeNull();
    expect(codigo).not.toBeNull();
    expect(fechas[0]?.className).toContain('formulario-fecha');
  });

  it('mantiene seis propiedades en el contenedor flexible y la etiqueta Registro del pliego', async () => {
    const { fixture } = await crearComponente();
    const elemento = fixture.nativeElement as HTMLElement;
    const propiedades = elemento.querySelector('.formulario-propiedades');

    expect(propiedades).not.toBeNull();
    expect(propiedades?.querySelectorAll('siaf-checkbox').length).toBe(6);
    expect(propiedades?.textContent).toContain('Registro del pliego');
  });

  it('mantiene disponible el popover informativo de Versión vinculada sin una selección previa', async () => {
    const { fixture, component } = await crearComponente();
    const elemento = fixture.nativeElement as HTMLElement;

    expect(elemento.querySelector('siaf-popover')).not.toBeNull();
    expect(elemento.querySelector('[popover-trigger]')?.getAttribute('aria-label')).toBe('Información sobre versión vinculada');

    component.alternarPopoverVersionVinculada();
    fixture.detectChanges();

    const popover = elemento.querySelector('siaf-popover [role="dialog"]') as HTMLElement;
    expect(popover).not.toBeNull();
    expect(popover.textContent).toContain('¿Qué es una versión vinculada?');
    expect(popover.textContent).toContain('Versión activa y disponible de otro proceso del mismo año que se usa como fuente de esta versión.');
    expect(popover.textContent).toContain('Entendido');
  });

  it('conserva el formulario al cerrar la confirmación de Cancelar y sólo navega al aceptarla', async () => {
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.confirmarProceso(['apm']);
    component.cambiarCodigo('8');

    component.cancelar();

    expect(component.confirmacionCancelacionAbierta()).toBeTrue();
    expect(navegar).not.toHaveBeenCalled();

    component.cerrarConfirmacionCancelacion();

    expect(component.confirmacionCancelacionAbierta()).toBeFalse();
    expect(component.procesoSeleccionado()?.id).toBe('apm');
    expect(component.codigo()).toBe('8');
    expect(navegar).not.toHaveBeenCalled();

    component.cancelar();
    component.confirmarCancelacion();

    expect(component.confirmacionCancelacionAbierta()).toBeFalse();
    expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones');
  });

  it('regresa directamente a la bandeja al cancelar sin cambios pendientes', async () => {
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    component.cancelar();

    expect(component.confirmacionCancelacionAbierta()).toBeFalse();
    expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones');
  });

  it('aplica la incompatibilidad de Editable con Disponible, Oficial y Definitiva en el formulario', async () => {
    const { component } = await crearComponente();
    component.confirmarProceso(['apm']);

    component.cambiarDisponible(true);
    component.cambiarEditable(true);
    expect(component.disponible()).toBeTrue();
    expect(component.editable()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');
    component.cerrarMensajeValidacion();
    expect(component.mensajeValidacion()).toBe('');
    expect(component.disponible()).toBeTrue();
    component.cambiarEditable(true);
    expect(component.mensajeValidacion()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');

    component.cambiarDisponible(false);
    component.cambiarEditable(true);
    component.cambiarOficial(true);
    expect(component.editable()).toBeTrue();
    expect(component.oficial()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');

    component.cambiarEditable(false);
    component.cambiarOficial(true);
    component.cambiarDefinitiva(true);
    component.cambiarDisponible(true);
    expect(component.oficial()).toBeTrue();
    expect(component.definitiva()).toBeTrue();
    expect(component.disponible()).toBeTrue();
  });

  it('bloquea el grabado si una combinación incompatible llega al estado del formulario', async () => {
    const { component } = await crearComponente();
    component.confirmarProceso(['apm']);
    component.cambiarCodigo('8');
    component.cambiarNombre('Versión con combinación inválida');
    component.cambiarDescripcion('No debe persistirse.');
    // Simula datos precargados o un estado interno no válido: la defensa al
    // grabar debe impedir que llegue a la confirmación o a la persistencia.
    component.editable.set(true);
    component.oficial.set(true);

    component.grabar();

    expect(component.mensajeValidacion()).toBe('La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.');
    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.editable()).toBeTrue();
    expect(component.oficial()).toBeTrue();
  });

  it('permite registrar un Nombre que coincide únicamente con una versión inactiva', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Asignación Presupuestaria Multianual versión actualizada', descripcion: 'Versión inactiva.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    }]));
    const { component } = await crearComponente();
    component.confirmarProceso(['apm']);
    component.cambiarCodigo('5');
    component.cambiarNombre('Asignación Presupuestaria Multianual versión actualizada');
    component.cambiarDescripcion('Nueva versión permitida.');

    component.grabar();

    expect(component.mensajeValidacion()).toBe('');
    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
  });

  it('bloquea MSG-003 cuando el Nombre coincide con otra versión activa', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Asignación Presupuestaria Multianual versión actualizada', descripcion: 'Versión activa.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    }]));
    const { component } = await crearComponente();
    component.confirmarProceso(['apm']);
    component.cambiarCodigo('5');
    component.cambiarNombre('Asignación Presupuestaria Multianual versión actualizada');
    component.cambiarDescripcion('Nueva versión bloqueada.');

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('Ya existe una versión con el mismo nombre para el año y el proceso seleccionados.');
  });

  it('mantiene RN-GEN-014 para Código aunque la coincidencia esté inactiva', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Versión inactiva', descripcion: 'Versión inactiva.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    }]));
    const { component } = await crearComponente();
    component.confirmarProceso(['apm']);
    component.cambiarCodigo('2');
    component.cambiarNombre('Nombre diferente');
    component.cambiarDescripcion('Descripción diferente.');

    component.grabar();

    expect(component.mensajeValidacion()).toBe('Ya existe una versión registrada con el mismo año, proceso y código.');
  });

  it('bloquea la reactivación si otra versión activa tiene el mismo Nombre', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Nombre duplicado', descripcion: 'Versión activa.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    }]));
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 5, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Nombre duplicado', descripcion: 'Versión inactiva.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    } }, '', '/');
    const { component } = await crearComponente();
    component.cambiarEstado('activo');

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('Ya existe una versión con el mismo nombre para el año y el proceso seleccionados.');
  });

  it('permite reactivar cuando no hay otra versión activa con el mismo Nombre', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 2, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '2', nombre: 'Nombre distinto', descripcion: 'Versión activa.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    }]));
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 5, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Nombre reactivable', descripcion: 'Versión inactiva.',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    } }, '', '/');
    const { component } = await crearComponente();
    component.cambiarEstado('activo');

    component.grabar();

    expect(component.mensajeValidacion()).toBe('');
    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
  });

  it('mantiene Grabar habilitado y aplica MSG-012 al faltar obligatorios', async () => {
    const { component } = await crearComponente();
    component.cambiarAnio('');

    expect(component.puedeGrabar()).toBeTrue();

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('Campos obligatorios pendientes');
    expect(component.descripcionMensajeValidacion()).toBe('No se puede grabar el registro. Complete los campos obligatorios señalados e inténtelo nuevamente.');
    expect(component.errorAnio()).toBe(' ');
    expect(component.errorProceso()).toBeTrue();
    expect(component.errorCodigo()).toBe('');
    expect(component.errorNombre()).toBe('');
    expect(component.errorDescripcion()).toBe('');

    component.cerrarMensajeCamposObligatorios();

    expect(component.mensajeValidacion()).toBe('');
    expect(component.errorAnio()).toBe('');
    expect(component.errorProceso()).toBeFalse();

    component.grabar();

    expect(component.mensajeValidacion()).toBe('Campos obligatorios pendientes');

    component.ocultarMsg012AnteInteraccion({ target: document.createElement('button') } as unknown as Event);

    expect(component.mensajeValidacion()).toBe('');
    expect(component.errorAnio()).toBe('');
    expect(component.errorProceso()).toBeFalse();

    component.grabar();

    expect(component.mensajeValidacion()).toBe('Campos obligatorios pendientes');

    component.confirmarProceso(['apm']);

    expect(component.mensajeValidacion()).toBe('');
    expect(component.errorAnio()).toBe('');
    expect(component.errorProceso()).toBeFalse();
    expect(component.errorCodigo()).toBe('');
    expect(component.errorNombre()).toBe('');
    expect(component.errorDescripcion()).toBe('');

    component.grabar();

    expect(component.mensajeValidacion()).toBe('Campos obligatorios pendientes');
    expect(component.errorAnio()).toBe(' ');
    expect(component.errorNombre()).toBe(' ');
    expect(component.errorDescripcion()).toBe(' ');

    component.cambiarAnio('2027');

    expect(component.mensajeValidacion()).toBe('');
    expect(component.errorNombre()).toBe('');
    expect(component.errorDescripcion()).toBe('');

    component.cambiarNombre('Versión de prueba');
    component.cambiarDescripcion('Descripción de prueba');

    expect(component.errorNombre()).toBe('');
    expect(component.errorDescripcion()).toBe('');
  });

  it('no hereda Vigente de un estado de navegación residual al crear', async () => {
    history.replaceState({
      registroVersion: {
        id: 98, anio: '2026', proceso: PROCESO_PROGRAMACION_PMP, codigo: '98', nombre: 'Versión residual', descripcion: 'Descripción residual',
        editable: false, pliego: false, vigente: true, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
      },
      edicionVersion: false,
    }, '', '/');
    const { component } = await crearComponente();

    expect(component.esEdicion).toBeFalse();
    expect(component.vigente()).toBeFalse();
  });

  it('mantiene el proceso PMP padre como dato, pero lo excluye de la selección', async () => {
    const { component } = await crearComponente();

    expect(component.procesos).toContain(jasmine.objectContaining({ id: 'pmp' }));
    expect(component.procesosSeleccionables.map(proceso => proceso.id)).toEqual(['apm', 'pmp-ue', 'fap']);
    expect(component.procesosFiltrados()).toHaveSize(3);

    component.confirmarProceso(['pmp']);

    expect(component.procesoSeleccionado()).toBeNull();
  });

  it('conserva el valor guardado de Vigente al editar', async () => {
    history.replaceState({
      edicionVersion: true,
      registroVersion: {
        id: 99, anio: '2026', proceso: PROCESO_PROGRAMACION_PMP, codigo: '99', nombre: 'Versión existente', descripcion: 'Descripción existente',
        editable: false, pliego: false, vigente: true, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
      },
    }, '', '/');
    const { component } = await crearComponente();

    expect(component.esEdicion).toBeTrue();
    expect(component.vigente()).toBeTrue();
  });

  it('bloquea los datos de una versión inactiva hasta reactivarla', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 97, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '7', nombre: 'Versión inactiva', descripcion: 'Descripción inactiva',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    } }, '', '/');
    const { component } = await crearComponente();

    expect(component.edicionInactiva()).toBeTrue();
    component.cambiarNombre('Cambio no permitido');
    expect((component as any).validarParaGrabar()).toContain('No se pueden modificar');
    component.estado.set('activo');
    expect(component.edicionInactiva()).toBeFalse();
    component.grabar();
    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
  });

  it('reactiva una versión con una nueva fecha desde y sin fecha hasta al confirmar', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 96, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '6', nombre: 'Versión inactiva para reactivar', descripcion: 'Descripción inactiva',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '01/01/2026', hasta: '02/01/2026', auditadoEn: '02/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarEstado('activo');

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
    expect(component.fechaDesde()).toBe('2026-01-01');
    expect(component.fechaHasta()).toBe('2026-01-02');

    component.confirmarGrabacion();

    expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones', jasmine.objectContaining({
      state: jasmine.objectContaining({
        registroVersion: jasmine.objectContaining({ estado: 'Activo', desde: fechaOperacionActual(), hasta: '-' }),
      }),
    }));
  });

  it('no modifica las fechas de una reactivación cuando se cancela el modal de grabación', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 95, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión inactiva cancelada', descripcion: 'Descripción inactiva',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Inactivo', desde: '03/01/2026', hasta: '04/01/2026', auditadoEn: '04/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarEstado('activo');

    component.grabar();
    component.cerrarConfirmacionGrabacion();

    expect(component.fechaDesde()).toBe('2026-01-03');
    expect(component.fechaHasta()).toBe('2026-01-04');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('normaliza una versión activa persistida con fecha hasta como una reactivación previa', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 94, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '4', nombre: 'Versión reactivada', descripcion: 'Descripción reactivada',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '05/07/2026', hasta: '14/11/2026', auditadoEn: '14/11/2026 08:00',
    }]));

    const { component } = await crearComponente();

    expect(component.registrosGrabados()[0].desde).toBe('14/11/2026');
    expect(component.registrosGrabados()[0].hasta).toBe('-');
  });

  it('mantiene el proceso seleccionado al editar aunque se emita el cierre de su tarjeta', async () => {
    history.replaceState({
      edicionVersion: true,
      registroVersion: {
        id: 100, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '1', nombre: 'Versión existente', descripcion: 'Descripción existente',
        editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
        estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
      },
    }, '', '/');
    const { component } = await crearComponente();

    component.retirarProceso();

    expect(component.procesoSeleccionado()?.id).toBe('apm');
    expect(component.codigo()).toBe('1');
  });

  it('normaliza el proceso y la versión vinculada cargados desde la sesión', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 1, anio: '2027', proceso: 'M02.1.9.1 Asignación Presupuestaria Multianual', codigo: '1', nombre: 'Versión persistida', descripcion: 'Descripción persistida',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
      vinculada: { anio: '2027', proceso: 'M02.1.9.2 Programación Multianual Pliego - UE', codigo: '1', nombre: 'Versión vinculada' },
    }, {
      id: 2, anio: '2027', proceso: 'M02.1.9 Programación Multianual Presupuestaria', codigo: '2', nombre: 'Versión PMP persistida', descripcion: 'Descripción PMP persistida',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00',
    }]));

    const { component } = await crearComponente();

    expect(component.registrosGrabados()[0].proceso).toBe('M02.01.02.01.01 Programación Multianual Presupuestaria (DGPP – MEF) - APM');
    expect(component.registrosGrabados()[0].vinculada?.proceso).toBe('M02.01.02.01.02 Programación Multianual Presupuestal - Pliegos y UE');
    expect(component.registrosGrabados()[1].proceso).toBe(PROCESO_PROGRAMACION_PMP);
  });

  [false, true].forEach(vigente => {
    it(`guarda una alta con Vigente ${vigente ? 'seleccionado' : 'desmarcado'}`, async () => {
      const { component, router } = await crearComponente();
      const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
      component.confirmarProceso(['apm']);
      component.cambiarCodigo(vigente ? '102' : '101');
      component.cambiarNombre(vigente ? 'Versión vigente de prueba' : 'Versión no vigente de prueba');
      component.cambiarDescripcion(vigente ? 'Registro con la condición vigente.' : 'Registro sin la condición vigente.');
      component.vigente.set(vigente);

      component.grabar();

      expect(component.confirmacionGrabacionAbierta()).toBeTrue();
      expect(component.tituloConfirmacionGrabacion()).toBe('¿Está seguro de grabar la versión de presupuesto?');
      expect(component.descripcionConfirmacionGrabacion()).toBe('');
      expect(navegar).not.toHaveBeenCalled();

      component.confirmarGrabacion();

      expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones', jasmine.objectContaining({
        state: jasmine.objectContaining({
          registroVersion: jasmine.objectContaining({ vigente }),
        }),
      }));
    });
  });

  it('muestra una alerta informativa al inactivar una versión activa con condiciones únicas y conserva sus valores al grabar', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 201, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '8', nombre: 'Versión vigente', descripcion: 'Descripción vigente',
      editable: false, pliego: false, vigente: true, oficial: true, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarEstado('inactivo');

    expect(component.mostrarAlertaInactivacion()).toBeTrue();
    expect(component.mensajeConfirmacionInactivacion()).toContain('Vigente, Oficial');

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
    expect(component.tituloConfirmacionGrabacion()).toBe('¿Desea guardar los cambios?');
    expect(component.descripcionConfirmacionGrabacion()).toBe('Los cambios realizados en la versión quedarán registrados.');
    expect(navegar).not.toHaveBeenCalled();

    component.confirmarGrabacion();

    expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones', jasmine.objectContaining({
      state: jasmine.objectContaining({
        registroVersion: jasmine.objectContaining({ estado: 'Inactivo', vigente: true, oficial: true }),
      }),
    }));
  });

  it('restaura inmediatamente el borrador original al seleccionar Inactivo y conserva esos valores al grabar', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 207, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión original', descripcion: 'Descripción original',
      editable: false, pliego: true, vigente: true, oficial: false, definitiva: true, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);

    component.cambiarNombre('Nombre temporal');
    component.cambiarDescripcion('Descripción temporal');
    component.editable.set(false); component.pliego.set(false); component.vigente.set(false); component.oficial.set(true); component.definitiva.set(false); component.disponible.set(true);
    component.cambiarEstado('inactivo');

    expect(component.estado()).toBe('inactivo');
    expect(component.edicionInactiva()).toBeTrue();
    expect(component.nombre()).toBe('Versión original');
    expect(component.descripcion()).toBe('Descripción original');
    expect(component.editable()).toBeFalse();
    expect(component.pliego()).toBeTrue();
    expect(component.vigente()).toBeTrue();
    expect(component.oficial()).toBeFalse();
    expect(component.definitiva()).toBeTrue();
    expect(component.disponible()).toBeFalse();
    expect(component.condicionesDeInactivacion()).toEqual(['Vigente', 'Definitiva']);

    component.cambiarEstado('activo');
    expect(component.edicionInactiva()).toBeFalse();
    expect(component.nombre()).toBe('Versión original');
    expect(component.vigente()).toBeTrue();

    component.cambiarEstado('inactivo');

    component.grabar();
    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
    component.confirmarGrabacion();

    expect(navegar).toHaveBeenCalledWith('/procesos/catalogo-versiones', jasmine.objectContaining({
      state: jasmine.objectContaining({
        registroVersion: jasmine.objectContaining({
          estado: 'Inactivo', nombre: 'Versión original', descripcion: 'Descripción original',
          editable: false, pliego: true, vigente: true, oficial: false, definitiva: true, disponible: false,
        }),
      }),
    }));
  });

  it('mantiene el borrador original restaurado cuando se cancela la confirmación de inactivación', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 208, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '6', nombre: 'Versión original', descripcion: 'Descripción original',
      editable: false, pliego: false, vigente: true, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarNombre('Nombre temporal');
    component.vigente.set(false);
    component.cambiarEstado('inactivo');

    component.grabar();
    component.cerrarConfirmacionGrabacion();

    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.nombre()).toBe('Versión original');
    expect(component.vigente()).toBeTrue();
    expect(component.estado()).toBe('inactivo');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('permite cerrar la alerta de inactivación y continuar con el guardado', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 202, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '9', nombre: 'Versión definitiva', descripcion: 'Descripción definitiva',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: true, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarEstado('inactivo');
    component.cerrarAlertaInactivacion();

    expect(component.mostrarAlertaInactivacion()).toBeFalse();
    expect(navegar).not.toHaveBeenCalled();
    expect(component.estado()).toBe('inactivo');

    component.grabar();

    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
    expect(navegar).not.toHaveBeenCalled();

    component.confirmarGrabacion();

    expect(navegar).toHaveBeenCalled();
  });

  it('inactiva sin advertencia una versión que no tiene condiciones únicas', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 203, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '10', nombre: 'Versión sin condición', descripcion: 'Descripción sin condición',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarEstado('inactivo');

    component.grabar();

    expect(component.mostrarAlertaInactivacion()).toBeFalse();
    expect(component.confirmacionGrabacionAbierta()).toBeTrue();
    expect(navegar).not.toHaveBeenCalled();

    component.confirmarGrabacion();

    expect(navegar).toHaveBeenCalled();
  });

  it('cierra el modal de edición sin guardar ni descartar los cambios del formulario', async () => {
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 206, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '13', nombre: 'Versión original', descripcion: 'Descripción original',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarNombre('Versión modificada');

    component.grabar();
    component.cerrarConfirmacionGrabacion();

    expect(component.confirmacionGrabacionAbierta()).toBeFalse();
    expect(component.nombre()).toBe('Versión modificada');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('rechaza inmediatamente la inactivación de PCM 5 referenciada por Pliego 1 y conserva el formulario', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 204, anio: '2027', proceso: PROCESO_PROGRAMACION_UE, codigo: '1', nombre: 'Versión del Pliego', descripcion: 'Descripción dependiente',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
      vinculada: { anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión PCM' },
    }]));
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 205, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión PCM', descripcion: 'Descripción de origen',
      editable: false, pliego: false, vigente: true, oficial: true, definitiva: true, disponible: true,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component, router } = await crearComponente();
    const navegar = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.cambiarNombre('Nombre sin guardar');
    component.cambiarEstado('inactivo');

    expect(component.mostrarAlertaInactivacion()).toBeFalse();
    expect(component.estado()).toBe('activo');
    expect(component.nombre()).toBe('Nombre sin guardar');
    expect(component.mensajeValidacion()).toContain('No es posible inactivar la versión porque se encuentra vinculada a otra versión activa del catálogo.');
    expect(component.mensajeValidacion()).toContain('«1 — Versión del Pliego»');
    expect(navegar).not.toHaveBeenCalled();

    component.cerrarMensajeValidacion();

    expect(component.mensajeValidacion()).toBe('');
    expect(component.estado()).toBe('activo');
    expect(component.nombre()).toBe('Nombre sin guardar');
    expect(component.mostrarAlertaInactivacion()).toBeFalse();

    component.cambiarEstado('inactivo');

    expect(component.mensajeValidacion()).toContain('No es posible inactivar la versión porque se encuentra vinculada a otra versión activa del catálogo.');
    expect(component.estado()).toBe('activo');
    expect(component.nombre()).toBe('Nombre sin guardar');
  });

  it('no aplica RN-GEN-025 al desmarcar Disponible', async () => {
    sessionStorage.setItem('siaf.catalogo-versiones.session.v1', JSON.stringify([{
      id: 206, anio: '2027', proceso: PROCESO_PROGRAMACION_UE, codigo: '1', nombre: 'Versión del Pliego', descripcion: 'Descripción dependiente',
      editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
      vinculada: { anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión PCM' },
    }]));
    history.replaceState({ edicionVersion: true, registroVersion: {
      id: 207, anio: '2027', proceso: PROCESO_ASIGNACION, codigo: '5', nombre: 'Versión PCM', descripcion: 'Descripción de origen',
      editable: false, pliego: false, vigente: true, oficial: true, definitiva: true, disponible: true,
      estado: 'Activo', desde: '01/01/2026', hasta: '-', auditadoEn: '01/01/2026 08:00',
    } }, '', '/');
    const { component } = await crearComponente();

    component.cambiarDisponible(false);

    expect(component.estado()).toBe('activo');
    expect(component.disponible()).toBeFalse();
    expect(component.mensajeValidacion()).toBe('');
  });
});
