import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';

import { BreadcrumbComponent } from '../../../shared/components/breadcrumb/breadcrumb.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SelectionColumn, SelectionSideNavComponent } from '../../../shared/components/selection-side-nav/selection-side-nav.component';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { EmptySectionComponent } from '../../../shared/ui/empty-section/empty-section.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { CheckboxComponent } from '../../../shared/ui/checkbox/checkbox.component';
import { DateTimePickerComponent } from '../../../shared/ui/date-time-picker/date-time-picker.component';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { RadioComponent } from '../../../shared/ui/radio/radio.component';
import { SummaryCardComponent, SummaryCardField } from '../../../shared/ui/summary-card/summary-card.component';
import { TextAreaControlComponent } from '../../../shared/ui/text-area-control/text-area-control.component';
import { TextFieldComponent } from '../../../shared/ui/text-field/text-field.component';
import { ANIO_DEMO, fechaOperacionActual, normalizarProcesoDemo, PROCESOS_VERSIONES_DEMO } from './catalogo-versiones-demo.data';

type ProcesoDemo = { id: string; codigo: string; nombre: string };
type VersionVinculadaDemo = { id: string; anio: string; proceso: string; codigo: string; nombre: string };
type RegistroVersionState = { id: number; anio: string; proceso: string; codigo: string; nombre: string; descripcion: string; editable: boolean; pliego: boolean; vigente: boolean; oficial: boolean; definitiva: boolean; disponible: boolean; estado: string; desde: string; hasta: string; auditadoEn: string; vinculada?: { anio: string; proceso: string; codigo: string; nombre: string; }; };
const SESSION_STORAGE_KEY = 'siaf.catalogo-versiones.session.v1';
const MENSAJE_INCOMPATIBILIDAD_EDITABLE = 'La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.';

@Component({
  selector: 'siaf-catalogo-versiones-registro',
  standalone: true,
  imports: [BreadcrumbComponent, PageHeaderComponent, AlertComponent, EmptySectionComponent, SelectionSideNavComponent, ButtonComponent, CheckboxComponent, DateTimePickerComponent, ModalComponent, RadioComponent, SummaryCardComponent, TextAreaControlComponent, TextFieldComponent],
  template: `
    <main class="min-h-[calc(100vh-56px)] overflow-x-hidden bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <siaf-breadcrumb [items]="breadcrumbs" />
      <siaf-page-header title="CONFIGURACIÓN DE VERSIONES POR PROCESO PRESUPUESTARIO" />

      <section class="w-full p-siaf-md">
        <article class="w-full rounded-siaf-md bg-surface p-siaf-md">
          <header class="flex min-h-10 items-center justify-between gap-siaf-md">
            <h2 class="m-0 text-base font-bold uppercase tracking-[0.02px] text-text">{{ esEdicion ? 'EDITAR REGISTRO DE VERSIÓN' : 'AGREGAR REGISTRO DE VERSIÓN' }}</h2>
            <div class="flex shrink-0 items-center gap-siaf-xs">
              <siaf-button variant="outline" (click)="cancelar()">Cancelar</siaf-button>
              <siaf-button variant="accent" [loading]="grabando()" [disabled]="!puedeGrabar()" (click)="grabar()">Grabar</siaf-button>
            </div>
          </header>

          @if (mostrarAlertaInactivacion()) {
            <div class="mt-siaf-md">
              <siaf-alert tone="info" [title]="mensajeConfirmacionInactivacion()" [showClose]="true" (closed)="cerrarAlertaInactivacion()" />
            </div>
          }

          <div class="mt-siaf-lg grid gap-siaf-lg">
            @if (mensajeValidacion()) {
              <siaf-alert
                data-msg-012
                tone="error"
                [title]="mensajeValidacion()"
                [description]="descripcionMensajeValidacion()"
                [showClose]="true"
                (closed)="cerrarMensajeValidacion()"
              />
            }
            <section class="grid gap-siaf-md">
              <div class="max-w-[294px]"><siaf-input label="Año" [required]="true" [autoSuccess]="false" [disabled]="esEdicion" [error]="errorAnio()" [value]="anio()" (valueChange)="cambiarAnio($any($event))" (blurred)="validarAnioAlSalir()" /></div>
              @if (procesoSeleccionado()) {
                <section class="grid gap-siaf-md">
                  <div class="flex min-h-10 items-center justify-between gap-siaf-md">
                    <h3 class="m-0 text-sm font-bold uppercase text-text">Proceso</h3>
                    <siaf-button
                      variant="accent"
                      icon="search"
                      [iconOnly]="true"
                      ariaLabel="Buscar proceso"
                      [disabled]="true"
                    />
                  </div>
                  <div class="proceso-seleccionado" [class.proceso-seleccionado-bloqueado]="esEdicion" [attr.aria-disabled]="esEdicion ? 'true' : null">
                    <siaf-summary-card
                      [fields]="camposProcesoSeleccionado()"
                      [bordered]="true"
                      [showIndicator]="true"
                      [showClose]="true"
                      closeLabel="Quitar proceso"
                      (closed)="retirarProceso()"
                    />
                  </div>
                </section>
              } @else {
                <div
                  class="rounded-siaf-sm"
                  [class.border-2]="errorProceso()"
                  [class.border-[var(--sys-color-border-feedback-danger)]]="errorProceso()"
                  [attr.aria-invalid]="errorProceso() ? 'true' : null"
                >
                  <empty-section title="Proceso" message="No se ha seleccionado ningún proceso. Haga clic en el botón para realizar una selección." (actionClicked)="abrirSelectorProceso()" />
                </div>
              }
              <h3 class="m-0 text-sm font-bold uppercase text-text">Datos de versión</h3>
              <div class="grid gap-siaf-lg md:grid-cols-3">
                <siaf-input class="md:col-span-1" label="Código" [required]="true" [autoSuccess]="false" [disabled]="esEdicion || !procesoSeleccionado()" [error]="errorCodigo()" [value]="codigo()" (valueChange)="cambiarCodigo($any($event))" (blurred)="validarCodigoAlSalir()" />
                <siaf-input class="md:col-span-2" label="Nombre" [required]="true" [autoSuccess]="false" [disabled]="!procesoSeleccionado() || edicionInactiva()" [error]="errorNombre()" [value]="nombre()" (valueChange)="cambiarNombre($any($event))" />
              </div>
              <text-area-control placeholder="Descripción" [required]="true" [autoSuccess]="false" [disabled]="!procesoSeleccionado() || edicionInactiva()" [error]="errorDescripcion()" [maxlength]="500" [value]="descripcion()" (valueChange)="cambiarDescripcion($event)" />
            </section>

            <section class="grid gap-siaf-md">
              <h3 class="m-0 text-sm font-bold uppercase text-text">Propiedades de versión</h3>
              <div class="grid grid-cols-1 gap-siaf-xs sm:grid-cols-2 lg:grid-cols-3 lg:gap-siaf-lg 2xl:grid-cols-6">
                <siaf-checkbox label="Editable" [checked]="editable()" [disabled]="edicionInactiva()" (checkedChange)="cambiarEditable($event)" />
                <siaf-checkbox label="Registro del Pliego" [checked]="pliego()" [disabled]="edicionInactiva()" (checkedChange)="pliego.set($event)" />
                <siaf-checkbox label="Vigente" [checked]="vigente()" [disabled]="edicionInactiva()" (checkedChange)="vigente.set($event)" />
                <siaf-checkbox label="Oficial" [checked]="oficial()" [disabled]="edicionInactiva()" (checkedChange)="cambiarOficial($event)" />
                <siaf-checkbox label="Definitiva" [checked]="definitiva()" [disabled]="edicionInactiva()" (checkedChange)="cambiarDefinitiva($event)" />
                <div>
                  <siaf-checkbox label="Disponible" [checked]="disponible()" [disabled]="edicionInactiva()" (checkedChange)="cambiarDisponible($event)" />
                </div>
              </div>
            </section>

            @if (versionVinculadaSeleccionada()) {
              <section class="grid gap-siaf-md">
                <div class="flex min-h-10 items-center justify-between gap-siaf-md">
                  <h3 class="m-0 text-sm font-bold uppercase text-text">Versión vinculada</h3>
                  <siaf-button variant="accent" icon="search" [iconOnly]="true" ariaLabel="Buscar versión vinculada" [disabled]="edicionInactiva()" (click)="abrirSelectorVersionVinculada()" />
                </div>
                <div class="version-vinculada-card">
                  <siaf-summary-card [fields]="camposVersionVinculada()" [bordered]="true" [showIndicator]="true" [showClose]="!edicionInactiva()" closeLabel="Quitar versión vinculada" (closed)="retirarVersionVinculada()" />
                </div>
              </section>
            } @else {
              <empty-section title="Versión vinculada" message="No se ha seleccionado ninguna versión. Haga clic en el botón para realizar una selección." [disabled]="!procesoSeleccionado() || edicionInactiva()" (actionClicked)="abrirSelectorVersionVinculada()">
                @if (!versionesVinculables().length && alertaVersionVinculadaVisible()) {
                  <siaf-alert tone="info" title="No existen versiones disponibles para vincular." [showClose]="true" (closed)="cerrarAlertaVersionVinculada()" />
                }
              </empty-section>
            }

            <section class="grid gap-siaf-md">
              <h3 class="m-0 text-sm font-bold uppercase text-text">Vigencia de versión</h3>
              <div class="grid items-start gap-siaf-lg md:grid-cols-3">
                <siaf-radio-group label="Estado" name="estado-version" [inline]="true" [disabled]="!esEdicion" [options]="estados" [value]="estado()" (valueChange)="cambiarEstado($event)" />
                <siaf-date-time-picker label="Fecha desde" [fullWidth]="true" [defaultToToday]="false" [value]="fechaDesde()" [disabled]="true" [hint]="!esEdicion ? 'Será asignada cuando se grabe el registro.' : ''" />
                <siaf-date-time-picker label="Fecha hasta" [fullWidth]="true" [defaultToToday]="false" [value]="fechaHasta()" [displayValueOverride]="fechaHastaPendienteDeCierre() ? '-' : ''" [disabled]="true" [hint]="fechaHastaPendienteDeCierre() ? 'Será asignada cuando se grabe el registro' : ''" />
              </div>
            </section>
          </div>
        </article>
      </section>

      <siaf-selection-side-nav
        title="Selección de procesos"
        mode="single"
        idKey="id"
        [open]="selectorProcesoAbierto()"
        [columns]="columnasProceso"
        [rows]="procesosFiltrados()"
        [searchValue]="busquedaProceso()"
        [selectedIds]="procesoTemporalIds()"
        [paginated]="true"
        [showTopPagination]="true"
        [showRowsPerPage]="true"
        [pageSize]="10"
        [totalItems]="procesosSeleccionables.length"
        [totalPages]="1"
        (searchChange)="busquedaProceso.set($event)"
        (selectionChange)="procesoTemporalIds.set($event)"
        (accepted)="confirmarProceso($event)"
        (closed)="cerrarSelectorProceso()"
      />

      <siaf-selection-side-nav
        title="Selección de versiones"
        mode="single"
        idKey="id"
        [open]="selectorVersionVinculadaAbierto()"
        [columns]="columnasVersionVinculada"
        [rows]="versionesVinculables()"
        [selectedIds]="versionVinculadaTemporalIds()"
        [paginated]="true"
        [showTopPagination]="true"
        [showRowsPerPage]="true"
        [pageSize]="10"
        [totalItems]="versionesVinculables().length"
        [totalPages]="1"
        (selectionChange)="versionVinculadaTemporalIds.set($event)"
        (accepted)="confirmarVersionVinculada($event)"
        (closed)="selectorVersionVinculadaAbierto.set(false)"
      />

      <siaf-modal
        [open]="confirmacionGrabacionAbierta()"
        variant="custom"
        [title]="tituloConfirmacionGrabacion()"
        [description]="descripcionConfirmacionGrabacion()"
        illustrationSrc="assets/figma/modals/save_1.svg"
        [showIllustration]="true"
        (confirmed)="confirmarGrabacion()"
        (canceled)="cerrarConfirmacionGrabacion()"
        (closed)="cerrarConfirmacionGrabacion()"
      />

      <siaf-modal
        [open]="confirmacionCancelacionAbierta()"
        variant="custom"
        [title]="tituloConfirmacionCancelacion()"
        [description]="descripcionConfirmacionCancelacion()"
        illustrationSrc="assets/figma/modals/cancel.svg"
        [showIllustration]="true"
        (confirmed)="confirmarCancelacion()"
        (canceled)="cerrarConfirmacionCancelacion()"
        (closed)="cerrarConfirmacionCancelacion()"
      />
    </main>
  `,
  styles: `
    :host ::ng-deep siaf-breadcrumb nav,
    :host ::ng-deep siaf-page-header header { padding-left: var(--sys-padding-base-md, 16px); padding-right: var(--sys-padding-base-md, 16px); }
    :host ::ng-deep siaf-breadcrumb nav { height: auto; min-height: 40px; padding-top: var(--sys-padding-base-md, 16px); padding-bottom: var(--sys-padding-base-md, 16px); }
    :host ::ng-deep siaf-page-header header { padding-top: var(--sys-padding-base-md, 16px); padding-bottom: var(--sys-padding-base-md, 16px); }
    :host ::ng-deep .proceso-seleccionado-bloqueado siaf-summary-card button { pointer-events: none; cursor: not-allowed; opacity: 0.45; }

    /* La card vinculada conserva el componente del UI Kit, con una distribución propia para sus cuatro datos. */
    :host ::ng-deep .version-vinculada-card siaf-summary-card section { align-items: flex-start; }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div {
      min-width: 0;
      flex: none;
    }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div > span,
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div > div,
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div > div > span {
      height: auto;
      overflow: visible;
      text-overflow: clip;
      white-space: normal;
    }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div > div { align-items: flex-start; }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div > div > span { overflow-wrap: anywhere; }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div:nth-child(1) > div > span,
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > div > div:nth-child(3) > div > span {
      overflow-wrap: normal;
      white-space: nowrap;
    }
    :host ::ng-deep .version-vinculada-card siaf-summary-card section > button { align-self: flex-start; }

    @media (min-width: 640px) {
      :host ::ng-deep .version-vinculada-card siaf-summary-card section > div {
        grid-template-columns: minmax(0, 8fr) minmax(0, 42fr) minmax(0, 8fr) minmax(0, 42fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoVersionesRegistroComponent {
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly registroEdicion = history.state?.['registroVersion'] as RegistroVersionState | undefined;
  readonly esEdicion = Boolean(history.state?.['edicionVersion'] && this.registroEdicion);
  readonly versionCincoActualizada = Boolean(history.state?.['versionCincoActualizada']);
  readonly versionCincoOficial = Boolean(history.state?.['versionCincoOficial']);
  readonly versionCincoDefinitiva = Boolean(history.state?.['versionCincoDefinitiva']);
  readonly versionCincoEditable = Boolean(history.state?.['versionCincoEditable']);
  readonly versionCincoPliego = Boolean(history.state?.['versionCincoPliego']);
  readonly versionCincoVigente = Boolean(history.state?.['versionCincoVigente']);
  readonly versionCincoDisponible = Boolean(history.state?.['versionCincoDisponible']);
  readonly versionSeisDisponible = Boolean(history.state?.['versionSeisDisponible']);
  readonly nuevoProcesoExistente = Boolean(history.state?.['nuevoProcesoExistente']);

  constructor() {
    this.title.setTitle('Catálogo de Versiones · SIAF-RP');
  }

  @HostListener('document:pointerdown', ['$event'])
  @HostListener('document:focusin', ['$event'])
  ocultarMsg012AnteInteraccion(event: Event): void {
    const target = event.target;
    if (target instanceof Element && target.closest('[data-msg-012]')) return;
    this.limpiarMarcasObligatorios();
  }

  readonly breadcrumbs = [
    { label: 'Inicio', href: '/panel' },
    { label: 'Clasificadores y catálogos' },
    { label: 'Catálogos' },
    { label: 'Catálogo de Versiones por Proceso Presupuestario', href: '/procesos/catalogo-versiones' },
    { label: 'Configuración de versiones por proceso presupuestario', href: '/procesos/catalogo-versiones' },
    { label: this.esEdicion ? 'Editar registro' : 'Agregar registro' },
  ];
  readonly estados = [{ label: 'Activo', value: 'activo' }, { label: 'Inactivo', value: 'inactivo' }];
  readonly procesos: ProcesoDemo[] = PROCESOS_VERSIONES_DEMO;
  /** RN-GEN-002: el proceso PMP padre se conserva como dato, pero no es seleccionable. */
  readonly procesosSeleccionables = this.procesos.filter(proceso => proceso.id !== 'pmp');
  readonly columnasProceso: SelectionColumn<ProcesoDemo>[] = [
    { key: 'codigo', label: 'Código', widthClass: 'w-40' },
    { key: 'nombre', label: 'Nombre' },
  ];
  readonly columnasVersionVinculada: SelectionColumn<VersionVinculadaDemo>[] = [
    { key: 'anio', label: 'Año', widthClass: 'w-24' },
    { key: 'proceso', label: 'Proceso' },
    { key: 'codigo', label: 'Código', widthClass: 'w-24' },
    { key: 'nombre', label: 'Nombre' },
  ];
  readonly selectorProcesoAbierto = signal(false);
  readonly selectorVersionVinculadaAbierto = signal(false);
  readonly confirmacionGrabacionAbierta = signal(false);
  readonly confirmacionCancelacionAbierta = signal(false);
  readonly grabando = signal(false);
  readonly intentoGrabacion = signal(false);
  readonly mostrarErroresObligatorios = signal(false);
  readonly anioValidado = signal(false);
  readonly codigoValidado = signal(false);
  readonly mensajeValidacion = signal('');
  readonly alertaInactivacionCerrada = signal(false);
  readonly busquedaProceso = signal('');
  readonly procesoTemporalIds = signal<string[]>([]);
  readonly procesoSeleccionado = signal<ProcesoDemo | null>(this.esEdicion ? this.procesos.find(proceso => this.registroEdicion?.proceso.startsWith(`${proceso.codigo} `)) ?? null : null);
  readonly anio = signal(this.registroEdicion?.anio ?? ANIO_DEMO);
  readonly registrosGrabados = signal<RegistroVersionState[]>(this.cargarRegistrosGrabados());
  readonly versionVinculadaSeleccionada = signal<VersionVinculadaDemo | null>(this.versionVinculadaInicial());
  readonly versionVinculadaId = signal(this.versionVinculadaSeleccionada()?.id ?? '');
  readonly versionVinculadaTemporalIds = signal<string[]>([]);
  readonly alertaVersionVinculadaVisible = signal(false);
  readonly conflictoDisponible = signal<RegistroVersionState | null>(null);
  readonly tituloConfirmacionGrabacion = computed(() => this.esEdicion ? '¿Desea guardar los cambios?' : '¿Está seguro de grabar la versión de presupuesto?');
  readonly descripcionConfirmacionGrabacion = computed(() => this.esEdicion ? 'Los cambios realizados en la versión quedarán registrados.' : '');
  readonly tituloConfirmacionCancelacion = computed(() => this.esEdicion ? '¿Está seguro(a) de cancelar la modificación?' : '¿Está seguro(a) de cancelar el registro?');
  readonly descripcionConfirmacionCancelacion = computed(() => this.esEdicion ? 'Se perderán los cambios realizados.' : 'Se perderán los datos ingresados.');
  readonly procesosFiltrados = computed(() => {
    const termino = this.busquedaProceso().trim().toLowerCase();
    return !termino
      ? this.procesosSeleccionables
      : this.procesosSeleccionables.filter(({ codigo, nombre }) => `${codigo} ${nombre}`.toLowerCase().includes(termino));
  });
  readonly camposProcesoSeleccionado = computed<SummaryCardField[]>(() => {
    const proceso = this.procesoSeleccionado();
    return proceso ? [
      { label: 'Código', value: proceso.codigo },
      { label: 'Nombre', value: proceso.nombre },
    ] : [];
  });
  readonly camposVersionVinculada = computed<SummaryCardField[]>(() => {
    const version = this.versionVinculadaSeleccionada();
    return version ? [
      { label: 'Año', value: version.anio },
      { label: 'Proceso', value: version.proceso },
      { label: 'Código', value: version.codigo },
      { label: 'Nombre', value: version.nombre },
    ] : [];
  });
  readonly versionesVinculables = computed<VersionVinculadaDemo[]>(() => {
    const proceso = this.procesoSeleccionado();
    if (!proceso) return [];
    const procesoActual = `${proceso.codigo} ${proceso.nombre}`;
    return this.registrosGrabados()
      .filter(registro => registro.disponible && registro.estado === 'Activo' && registro.anio === this.anio() && registro.proceso !== procesoActual)
      .map(registro => ({ id: String(registro.id), anio: registro.anio, proceso: registro.proceso, codigo: registro.codigo, nombre: registro.nombre }));
  });
  readonly opcionesVersionesVinculables = computed(() => this.versionesVinculables().map(version => ({ value: version.id, label: `${version.codigo} — ${version.nombre}` })));
  readonly mensajeConflictoDisponible = computed(() => {
    const conflicto = this.conflictoDisponible();
    return conflicto
      ? `La versión ${conflicto.codigo} — ${conflicto.nombre} de este proceso ya se encuentra disponible. Retire esa condición antes de establecer otra versión como disponible.`
      : '';
  });
  readonly codigo = signal(this.registroEdicion?.codigo ?? '');
  readonly nombre = signal(this.registroEdicion?.nombre ?? '');
  readonly descripcion = signal(this.registroEdicion?.descripcion ?? '');
  // Una alta inicia con Vigente desmarcado; solo una edición recupera el valor registrado.
  readonly editable = signal(this.registroEdicion?.editable ?? false); readonly pliego = signal(this.registroEdicion?.pliego ?? false); readonly vigente = signal(this.esEdicion ? (this.registroEdicion?.vigente ?? false) : false);
  readonly oficial = signal(this.registroEdicion?.oficial ?? false);
  readonly definitiva = signal(this.registroEdicion?.definitiva ?? false);
  readonly disponible = signal(this.registroEdicion?.disponible ?? false);
  readonly estado = signal(this.registroEdicion?.estado.toLowerCase() ?? 'activo');
  // Durante una baja, el único control editable es Estado. Esto aplica tanto
  // a una versión que ya estaba inactiva como a una activa recién cambiada a
  // Inactivo, antes de grabar.
  readonly edicionInactiva = computed(() => this.esEdicion && this.estado() === 'inactivo');
  readonly fechaDesde = signal(this.fechaParaInput(this.registroEdicion?.desde) ?? '');
  readonly fechaHasta = signal(this.fechaParaInput(this.registroEdicion?.hasta) ?? '');
  readonly fechaHastaPendienteDeCierre = computed(() =>
    this.esEdicion
    && this.registroEdicion?.estado === 'Activo'
    && this.estado() === 'inactivo'
  );
  /** Una inactivación conserva la instantánea original y solo cambia su estado. */
  readonly esInactivacion = computed(() =>
    this.esEdicion
    && this.registroEdicion?.estado === 'Activo'
    && this.estado() === 'inactivo'
  );
  readonly esReactivacion = computed(() =>
    this.esEdicion
    && this.registroEdicion?.estado === 'Inactivo'
    && this.estado() === 'activo'
  );
  readonly condicionesDeInactivacion = computed(() => {
    // RN-GEN-027: la advertencia se refiere al registro que se inactiva, no
    // a cambios temporales que serán descartados al confirmar la operación.
    const fuente = this.esInactivacion() ? this.registroEdicion : null;
    const vigente = fuente ? fuente.vigente : this.vigente();
    const oficial = fuente ? fuente.oficial : this.oficial();
    const definitiva = fuente ? fuente.definitiva : this.definitiva();
    const disponible = fuente ? fuente.disponible : this.disponible();
    return [
      ...(vigente ? ['Vigente'] : []),
      ...(oficial ? ['Oficial'] : []),
      ...(definitiva ? ['Definitiva'] : []),
      ...(disponible ? ['Disponible'] : []),
    ];
  });
  readonly mensajeConfirmacionInactivacion = computed(() => {
    const condiciones = this.condicionesDeInactivacion();
    const detalle = condiciones.length === 1 ? `la propiedad ${condiciones[0]}` : `las propiedades ${condiciones.join(', ')}`;
    return `La versión tiene ${detalle}. Se procederá con su inactivación y se conservarán sus propiedades registradas.`;
  });
  readonly mostrarAlertaInactivacion = computed(() => this.requiereConfirmacionInactivacion() && !this.alertaInactivacionCerrada());
  readonly errorAnio = computed(() => this.errorDeCampo('anio'));
  readonly errorCodigo = computed(() => this.errorDeCampo('codigo'));
  readonly errorNombre = computed(() => this.errorDeCampo('nombre'));
  readonly errorDescripcion = computed(() => this.errorDeCampo('descripcion'));
  readonly errorProceso = computed(() => this.mostrarErroresObligatorios() && !this.procesoSeleccionado());
  readonly esMensajeCamposObligatorios = computed(() => this.mensajeValidacion() === 'Campos obligatorios pendientes');
  readonly descripcionMensajeValidacion = computed(() =>
    this.esMensajeCamposObligatorios()
      ? 'No se puede grabar el registro. Complete los campos obligatorios señalados e inténtelo nuevamente.'
      : ''
  );
  readonly puedeGrabar = computed(() => !this.grabando());

  abrirSelectorProceso(): void {
    this.busquedaProceso.set('');
    this.procesoTemporalIds.set(this.procesoSeleccionado() ? [this.procesoSeleccionado()!.id] : []);
    this.selectorProcesoAbierto.set(true);
  }

  cerrarSelectorProceso(): void { this.selectorProcesoAbierto.set(false); }

  confirmarProceso(ids: string[]): void {
    const proceso = this.procesosSeleccionables.find(item => item.id === ids[0]) ?? null;
    if (!proceso) return;
    this.procesoSeleccionado.set(proceso);
    this.limpiarMarcasObligatorios();
    this.actualizarRegistrosGrabados();
    this.codigo.set(this.siguienteCodigo());
    this.limpiarVersionVinculada();
    this.selectorProcesoAbierto.set(false);
  }

  retirarProceso(): void {
    if (this.esEdicion) return;
    this.procesoSeleccionado.set(null);
    this.limpiarMarcasObligatorios();
    this.procesoTemporalIds.set([]);
    this.busquedaProceso.set('');
    this.codigo.set('');
    this.limpiarVersionVinculada();
  }

  seleccionarVersionVinculada(id: string): void {
    const version = this.versionesVinculables().find(item => item.id === id) ?? null;
    this.versionVinculadaId.set(version?.id ?? '');
    this.versionVinculadaSeleccionada.set(version);
  }

  abrirSelectorVersionVinculada(): void {
    if (!this.procesoSeleccionado()) return;
    this.actualizarRegistrosGrabados();
    if (!this.versionesVinculables().length) {
      this.alertaVersionVinculadaVisible.set(true);
      return;
    }
    this.alertaVersionVinculadaVisible.set(false);
    this.versionVinculadaTemporalIds.set(this.versionVinculadaId() ? [this.versionVinculadaId()] : []);
    this.selectorVersionVinculadaAbierto.set(true);
  }

  confirmarVersionVinculada(ids: string[]): void {
    this.seleccionarVersionVinculada(ids[0] ?? '');
    this.selectorVersionVinculadaAbierto.set(false);
  }

  retirarVersionVinculada(): void { this.limpiarVersionVinculada(); }

  cerrarAlertaVersionVinculada(): void { this.alertaVersionVinculadaVisible.set(false); }

  cambiarAnio(value: string): void {
    this.anio.set(value);
    this.anioValidado.set(false);
    this.limpiarValidacionAlCorregir();
    this.limpiarVersionVinculada();
    if (!this.esEdicion && this.procesoSeleccionado()) this.codigo.set(this.siguienteCodigo());
  }

  cambiarCodigo(value: string): void { this.codigo.set(value); this.codigoValidado.set(false); this.limpiarValidacionAlCorregir(); }
  cambiarNombre(value: string): void { this.nombre.set(value); this.limpiarValidacionAlCorregir(); }
  cambiarDescripcion(value: string): void { this.descripcion.set(value); this.limpiarValidacionAlCorregir(); }
  cambiarEstado(value: string): void {
    if (this.esEdicion && this.registroEdicion?.estado === 'Activo' && value === 'inactivo') {
      this.actualizarRegistrosGrabados();
      const mensajeBloqueo = this.mensajeInactivacionBloqueada(value);
      if (mensajeBloqueo) {
        this.estado.set('activo');
        this.alertaInactivacionCerrada.set(false);
        this.mensajeValidacion.set(mensajeBloqueo);
        return;
      }
      this.restaurarBorradorOriginalParaInactivacion();
    }
    this.estado.set(value);
    this.alertaInactivacionCerrada.set(false);
  }
  validarAnioAlSalir(): void {
    this.anioValidado.set(true);
    const mensaje = this.anio().trim() && !this.esAnioValido() ? 'El año debe ser un valor numérico de cuatro dígitos.' : '';
    this.mensajeValidacion.set(mensaje);
  }
  validarCodigoAlSalir(): void {
    this.codigoValidado.set(true);
    const mensaje = this.codigo().trim() && !this.esCodigoValido() ? 'El código debe ser un valor numérico mayor que cero.' : '';
    this.mensajeValidacion.set(mensaje);
  }

  grabar(): void {
    if (this.grabando()) return;
    this.intentoGrabacion.set(true);
    this.actualizarRegistrosGrabados();
    const mensaje = this.validarParaGrabar();
    this.mostrarErroresObligatorios.set(mensaje === 'Campos obligatorios pendientes');
    this.mensajeValidacion.set(mensaje);
    if (mensaje) return;
    this.confirmacionGrabacionAbierta.set(true);
  }

  cerrarConfirmacionGrabacion(): void { this.confirmacionGrabacionAbierta.set(false); }
  cerrarMensajeCamposObligatorios(): void {
    this.limpiarMarcasObligatorios();
  }
  cerrarMensajeValidacion(): void {
    // El cierre de una alerta sólo la oculta: no revierte el formulario ni
    // sustituye las validaciones que vuelven a ejecutarse al grabar.
    this.mensajeValidacion.set('');
    this.mostrarErroresObligatorios.set(false);
  }
  cerrarAlertaInactivacion(): void { this.alertaInactivacionCerrada.set(true); }

  confirmarGrabacion(): void {
    if (this.grabando()) return;
    const mensaje = this.validarParaGrabar();
    this.mostrarErroresObligatorios.set(mensaje === 'Campos obligatorios pendientes');
    this.mensajeValidacion.set(mensaje);
    if (mensaje) {
      this.confirmacionGrabacionAbierta.set(false);
      return;
    }
    this.grabando.set(true);
    this.confirmacionGrabacionAbierta.set(false);
    const fechaOperacion = this.fechaRegistro();
    const registro: RegistroVersionState = this.esInactivacion() ? {
      ...this.registroEdicion!,
      estado: 'Inactivo',
      hasta: fechaOperacion,
      auditadoEn: new Date().toLocaleString('es-PE'),
    } : {
      id: this.registroEdicion?.id ?? Date.now(),
      anio: this.anio().trim(),
      proceso: `${this.procesoSeleccionado()!.codigo} ${this.procesoSeleccionado()!.nombre}`,
      codigo: this.codigo().trim(),
      nombre: this.nombre().trim(),
      descripcion: this.descripcion().trim(),
      editable: this.editable(),
      pliego: this.pliego(),
      vigente: this.vigente(),
      oficial: this.oficial(),
      definitiva: this.definitiva(),
      disponible: this.disponible(),
      estado: this.estado() === 'inactivo' ? 'Inactivo' : 'Activo',
      // RN-GEN-028: una reactivación abre una nueva vigencia desde la fecha de operación.
      desde: this.esEdicion ? (this.esReactivacion() ? fechaOperacion : this.registroEdicion!.desde) : fechaOperacion,
      hasta: this.esEdicion
        ? (this.esReactivacion() ? '-' : (this.fechaHastaPendienteDeCierre() ? fechaOperacion : this.registroEdicion!.hasta))
        : (this.estado() === 'inactivo' ? fechaOperacion : '-'),
      auditadoEn: new Date().toLocaleString('es-PE'),
      vinculada: this.versionVinculadaSeleccionada() ? {
        anio: this.versionVinculadaSeleccionada()!.anio,
        proceso: this.versionVinculadaSeleccionada()!.proceso,
        codigo: this.versionVinculadaSeleccionada()!.codigo,
        nombre: this.versionVinculadaSeleccionada()!.nombre,
      } : undefined,
    };
    void this.router.navigateByUrl('/procesos/catalogo-versiones', {
      state: {
        registroVersion: registro,
        edicionVersion: this.esEdicion,
        mensajeResultado: this.esEdicion ? 'Registro actualizado con éxito' : 'La versión de presupuesto se registró correctamente.',
      }
    });
  }

  cambiarEditable(checked: boolean): void {
    if (checked && (this.disponible() || this.oficial() || this.definitiva())) {
      this.mensajeValidacion.set(MENSAJE_INCOMPATIBILIDAD_EDITABLE);
      return;
    }
    this.editable.set(checked);
    this.limpiarMensajeValidacion();
  }
  cambiarDisponible(checked: boolean): void { this.cambiarPropiedadIncompatible('disponible', checked); }
  cambiarOficial(checked: boolean): void { this.cambiarPropiedadIncompatible('oficial', checked); }
  cambiarDefinitiva(checked: boolean): void { this.cambiarPropiedadIncompatible('definitiva', checked); }

  private limpiarVersionVinculada(): void {
    this.versionVinculadaSeleccionada.set(null);
    this.versionVinculadaId.set('');
    this.versionVinculadaTemporalIds.set([]);
    this.selectorVersionVinculadaAbierto.set(false);
    this.alertaVersionVinculadaVisible.set(false);
    this.conflictoDisponible.set(null);
  }

  private cargarRegistrosGrabados(): RegistroVersionState[] {
    try {
      const registros = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) ?? '[]');
      const normalizados = Array.isArray(registros) ? (registros as RegistroVersionState[]).map(registro => {
        const desde = this.normalizarFechaDeVigencia(registro.desde);
        const hasta = this.normalizarFechaDeVigencia(registro.hasta);
        const activoConCierre = registro.estado === 'Activo' && hasta && hasta !== '-';
        return {
          ...registro,
          proceso: normalizarProcesoDemo(registro.proceso),
          ...(registro.anio === '2026' ? { anio: ANIO_DEMO } : {}),
          // Una versión Activa no puede conservar una fecha de cierre. Si la sesión
          // viene de una reactivación previa, su último cierre es la nueva vigencia.
          desde: activoConCierre ? hasta : desde,
          hasta: activoConCierre ? '-' : hasta,
          auditadoEn: registro.auditadoEn.replace('/2027', '/2026'),
          ...(registro.vinculada ? { vinculada: { ...registro.vinculada, proceso: normalizarProcesoDemo(registro.vinculada.proceso), ...(registro.vinculada.anio === '2026' ? { anio: ANIO_DEMO } : {}) } } : {}),
        };
      }) : [];
      if (normalizados.length) sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(normalizados));
      return normalizados;
    } catch {
      return [];
    }
  }

  private actualizarRegistrosGrabados(): void {
    this.registrosGrabados.set(this.cargarRegistrosGrabados());
  }

  /**
   * Una inactivación no conserva cambios transitorios. Al seleccionarla se
   * repone inmediatamente la instantánea con la que comenzó la edición; el
   * único valor que cambia después es Estado, establecido por cambiarEstado.
   */
  private restaurarBorradorOriginalParaInactivacion(): void {
    const inicial = this.registroEdicion;
    if (!inicial) return;

    this.anio.set(inicial.anio);
    this.procesoSeleccionado.set(this.procesos.find(proceso => inicial.proceso.startsWith(`${proceso.codigo} `)) ?? null);
    this.codigo.set(inicial.codigo);
    this.nombre.set(inicial.nombre);
    this.descripcion.set(inicial.descripcion);
    this.editable.set(inicial.editable);
    this.pliego.set(inicial.pliego);
    this.vigente.set(inicial.vigente);
    this.oficial.set(inicial.oficial);
    this.definitiva.set(inicial.definitiva);
    this.disponible.set(inicial.disponible);
    this.fechaDesde.set(this.fechaParaInput(inicial.desde) ?? '');
    this.fechaHasta.set(this.fechaParaInput(inicial.hasta) ?? '');

    const vinculada = this.versionVinculadaInicial();
    this.versionVinculadaSeleccionada.set(vinculada);
    this.versionVinculadaId.set(vinculada?.id ?? '');
    this.versionVinculadaTemporalIds.set([]);
    this.selectorVersionVinculadaAbierto.set(false);
    this.alertaVersionVinculadaVisible.set(false);
    this.conflictoDisponible.set(null);
    this.anioValidado.set(false);
    this.codigoValidado.set(false);
    this.intentoGrabacion.set(false);
    this.mostrarErroresObligatorios.set(false);
    this.mensajeValidacion.set('');
  }

  private versionVinculadaInicial(): VersionVinculadaDemo | null {
    const vinculada = this.registroEdicion?.vinculada;
    if (!vinculada) return null;
    const registro = this.registrosGrabados().find(item =>
      item.anio === vinculada.anio
      && item.proceso === vinculada.proceso
      && item.codigo === vinculada.codigo
    );
    // La relación actual debe seguir visible y conservarse aunque la versión
    // vinculada no esté entre los registros disponibles de la sesión.
    return registro ? {
      id: String(registro.id), anio: registro.anio, proceso: registro.proceso, codigo: registro.codigo, nombre: registro.nombre,
    } : {
      id: `vinculada-${vinculada.anio}-${vinculada.proceso}-${vinculada.codigo}`,
      anio: vinculada.anio,
      proceso: vinculada.proceso,
      codigo: vinculada.codigo,
      nombre: vinculada.nombre,
    };
  }

  private errorDeCampo(field: 'anio' | 'codigo' | 'nombre' | 'descripcion'): string {
    const required = this.mostrarErroresObligatorios() && (
      (field === 'anio' && !this.anio().trim())
      || (field === 'codigo' && !!this.procesoSeleccionado() && !this.codigo().trim())
      || (field === 'nombre' && !!this.procesoSeleccionado() && !this.nombre().trim())
      || (field === 'descripcion' && !!this.procesoSeleccionado() && !this.descripcion().trim())
    );
    if (required) return ' ';
    if (field === 'anio' && (this.anioValidado() || this.intentoGrabacion()) && this.anio().trim() && !this.esAnioValido()) return 'El año debe ser un valor numérico de cuatro dígitos.';
    if (field === 'codigo' && (this.codigoValidado() || this.intentoGrabacion()) && this.codigo().trim() && !this.esCodigoValido()) return 'El código debe ser un valor numérico mayor que cero.';
    if (field === 'descripcion' && this.descripcion().length > 500) return 'La descripción no puede exceder los 500 caracteres.';
    return '';
  }

  private esAnioValido(): boolean { return /^\d{4}$/.test(this.anio().trim()); }
  private esCodigoValido(): boolean { return /^\d+$/.test(this.codigo().trim()) && Number(this.codigo().trim()) > 0; }
  private procesoActual(): string { const proceso = this.procesoSeleccionado(); return proceso ? `${proceso.codigo} ${proceso.nombre}` : ''; }
  /** Secuencia demostrativa por Año + Proceso; nunca reutiliza códigos existentes. */
  private siguienteCodigo(): string {
    const proceso = this.procesoActual();
    const mayor = this.registrosGrabados()
      .filter(registro => registro.anio.trim() === this.anio().trim() && registro.proceso === proceso)
      .reduce((maximo, registro) => Math.max(maximo, Number(registro.codigo) || 0), 0);
    return String(mayor + 1);
  }
  private tieneCamposObligatoriosPendientes(): boolean {
    return !this.anio().trim()
      || !this.procesoSeleccionado()
      || !this.codigo().trim()
      || !this.nombre().trim()
      || !this.descripcion().trim();
  }
  private limpiarMarcasObligatorios(): void {
    if (this.esMensajeCamposObligatorios()) this.mensajeValidacion.set('');
    this.mostrarErroresObligatorios.set(false);
  }
  private limpiarValidacionAlCorregir(): void {
    this.mensajeValidacion.set('');
    this.mostrarErroresObligatorios.set(false);
  }
  private validarParaGrabar(): string {
    if (this.edicionInactiva() && this.modificoDatosDeInactiva()) return 'No se pueden modificar los datos ni las propiedades de una versión inactiva. Reactívela para editarlos.';
    // Es una defensa final: una combinación inválida no puede persistirse aun
    // si hubiera llegado por datos precargados o por un cambio interno.
    if (this.editable() && (this.disponible() || this.oficial() || this.definitiva())) return MENSAJE_INCOMPATIBILIDAD_EDITABLE;
    // La baja no registra el borrador del formulario; solo debe respetar su
    // bloqueo por referencias activas (RN-GEN-025).
    if (this.esInactivacion()) return this.mensajeInactivacionBloqueada();
    if (this.tieneCamposObligatoriosPendientes()) return 'Campos obligatorios pendientes';
    if (this.descripcion().length > 500) return 'La descripción no puede exceder los 500 caracteres.';
    if (!this.esAnioValido()) return 'El año debe ser un valor numérico de cuatro dígitos.';
    if (!this.esCodigoValido()) return 'El código debe ser un valor numérico mayor que cero.';
    if (this.esEdicion && this.registroEdicion?.estado === 'Activo' && this.estado() === 'inactivo'
      && this.esFechaAnterior(fechaOperacionActual(), this.registroEdicion.desde)) {
      return 'La Fecha hasta no puede ser anterior a la Fecha desde.';
    }

    const proceso = this.procesoActual(); const idActual = this.registroEdicion?.id;
    const comparables = this.registrosGrabados().filter(registro => registro.id !== idActual && registro.anio.trim() === this.anio().trim() && registro.proceso === proceso);
    if (comparables.some(registro => registro.codigo === this.codigo().trim())) return 'Ya existe una versión registrada con el mismo año, proceso y código.';
    // RN-GEN-015: el Nombre solo entra en conflicto con una versión activa.
    if (comparables.some(registro => registro.estado === 'Activo' && registro.nombre === this.nombre().trim())) return 'Ya existe una versión con el mismo nombre para el año y el proceso seleccionados.';
    if (comparables.some(registro => registro.descripcion === this.descripcion().trim())) return 'Ya existe una versión con la misma descripción para el año y el proceso seleccionados.';
    for (const [condicion, marcada] of [['Oficial', this.oficial()], ['Definitiva', this.definitiva()], ['Disponible', this.disponible()], ['Vigente', this.vigente()]] as const) {
      const conflicto = comparables.find(registro => registro[condicion.toLowerCase() as 'oficial' | 'definitiva' | 'disponible' | 'vigente']);
      if (marcada && conflicto) return `No se puede guardar: la versión ${conflicto.codigo} ya tiene la condición ${condicion} para el año ${this.anio().trim()} y el proceso seleccionado.`;
    }
    const mensajeInactivacion = this.mensajeInactivacionBloqueada();
    if (mensajeInactivacion) return mensajeInactivacion;
    return '';
  }

  private modificoDatosDeInactiva(): boolean {
    const inicial = this.registroEdicion;
    if (!inicial) return false;
    const vinculada = this.versionVinculadaSeleccionada();
    const mismaVinculada = (!vinculada && !inicial.vinculada) || (!!vinculada && !!inicial.vinculada
      && vinculada.anio === inicial.vinculada.anio && vinculada.proceso === inicial.vinculada.proceso
      && vinculada.codigo === inicial.vinculada.codigo && vinculada.nombre === inicial.vinculada.nombre);
    return this.nombre().trim() !== inicial.nombre || this.descripcion().trim() !== inicial.descripcion
      || this.editable() !== inicial.editable || this.pliego() !== inicial.pliego || this.vigente() !== inicial.vigente
      || this.oficial() !== inicial.oficial || this.definitiva() !== inicial.definitiva || this.disponible() !== inicial.disponible
      || !mismaVinculada;
  }

  /** RN-GEN-025: una baja no puede dejar activa una versión que la referencia. */
  private mensajeInactivacionBloqueada(estadoObjetivo = this.estado()): string {
    if (!this.esEdicion || this.registroEdicion?.estado !== 'Activo' || estadoObjetivo !== 'inactivo') return '';

    const referenciasActivas = this.registrosGrabados().filter(registro =>
      registro.id !== this.registroEdicion!.id
      && registro.estado === 'Activo'
      && !!registro.vinculada
      && registro.vinculada.anio === this.registroEdicion!.anio
      && registro.vinculada.proceso === this.registroEdicion!.proceso
      && registro.vinculada.codigo === this.registroEdicion!.codigo
    );

    if (!referenciasActivas.length) return '';
    const identificaciones = referenciasActivas.map(registro => `«${registro.codigo} — ${registro.nombre}»`);
    return `No es posible inactivar la versión porque se encuentra vinculada a otra versión activa del catálogo. Versiones activas que la referencian: ${identificaciones.join(', ')}.`;
  }

  /** RN-GEN-026: la baja de una versión activa con condiciones únicas requiere confirmación explícita. */
  private requiereConfirmacionInactivacion(): boolean {
    return this.esEdicion
      && this.registroEdicion?.estado === 'Activo'
      && this.estado() === 'inactivo'
      && this.condicionesDeInactivacion().length > 0;
  }
  private limpiarMensajeValidacion(): void { this.conflictoDisponible.set(null); this.mensajeValidacion.set(''); }
  private cambiarPropiedadIncompatible(propiedad: 'disponible' | 'oficial' | 'definitiva', checked: boolean): void {
    if (checked && this.editable()) {
      this.mensajeValidacion.set(MENSAJE_INCOMPATIBILIDAD_EDITABLE);
      return;
    }
    this[propiedad].set(checked);
    this.limpiarMensajeValidacion();
  }
  private tieneCambiosPendientes(): boolean {
    const proceso = this.procesoActual();
    const vinculada = this.versionVinculadaSeleccionada();
    const mismaVinculada = (actual?: RegistroVersionState['vinculada']) =>
      (!vinculada && !actual) || (!!vinculada && !!actual
        && vinculada.anio === actual.anio && vinculada.proceso === actual.proceso
        && vinculada.codigo === actual.codigo && vinculada.nombre === actual.nombre);
    if (!this.esEdicion) {
      return Boolean(this.anio().trim() !== ANIO_DEMO || proceso || this.codigo().trim() || this.nombre().trim() || this.descripcion().trim()
        || this.editable() || this.pliego() || this.disponible() || this.definitiva() || this.vigente()
        || this.estado() !== 'activo' || this.fechaDesde() || vinculada);
    }
    const inicial = this.registroEdicion!;
    return this.anio().trim() !== inicial.anio
      || proceso !== inicial.proceso
      || this.codigo().trim() !== inicial.codigo
      || this.nombre().trim() !== inicial.nombre
      || this.descripcion().trim() !== inicial.descripcion
      || this.editable() !== inicial.editable || this.pliego() !== inicial.pliego
      || this.vigente() !== inicial.vigente || this.oficial() !== inicial.oficial
      || this.definitiva() !== inicial.definitiva || this.disponible() !== inicial.disponible
      || this.estado() !== inicial.estado.toLowerCase()
      || this.fechaDesde() !== (this.fechaParaInput(inicial.desde) ?? '')
      || !mismaVinculada(inicial.vinculada);
  }

  private buscarConflictoDisponible(): RegistroVersionState | null {
    if (!this.disponible() || this.estado() !== 'activo') return null;
    const proceso = this.procesoSeleccionado();
    if (!proceso) return null;
    const procesoActual = `${proceso.codigo} ${proceso.nombre}`;
    const idActual = this.registroEdicion?.id;
    return this.registrosGrabados().find(registro =>
      registro.id !== idActual
      && registro.disponible
      && registro.estado === 'Activo'
      && registro.anio.trim() === this.anio().trim()
      && registro.proceso === procesoActual
    ) ?? null;
  }

  /** La fecha de vigencia nace al grabar, no durante la captura de una alta. */
  private fechaRegistro(): string {
    return fechaOperacionActual();
  }

  private esFechaAnterior(fecha: string, referencia: string): boolean {
    const aNumero = (valor: string) => {
      const [dia, mes, anio] = valor.split('/').map(Number);
      return new Date(anio, mes - 1, dia).getTime();
    };
    return aNumero(fecha) < aNumero(referencia);
  }

  private normalizarFechaDeVigencia(fecha: string): string {
    return fecha.replace(/\/2027$/, '/2026');
  }

  private fechaParaInput(fecha: string | undefined): string | null {
    if (!fecha || fecha === '-') return null;
    const [dia, mes, anio] = fecha.split('/');
    return anio && mes && dia ? `${anio}-${mes}-${dia}` : null;
  }

  cancelar(): void {
    if (this.tieneCambiosPendientes()) { this.confirmacionCancelacionAbierta.set(true); return; }
    void this.router.navigateByUrl('/procesos/catalogo-versiones');
  }
  cerrarConfirmacionCancelacion(): void { this.confirmacionCancelacionAbierta.set(false); }
  confirmarCancelacion(): void { this.confirmacionCancelacionAbierta.set(false); void this.router.navigateByUrl('/procesos/catalogo-versiones'); }
}
