import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';

import { BreadcrumbComponent } from '../../../shared/components/breadcrumb/breadcrumb.component';
import { DocumentHistoryPanelComponent, DocumentHistorySummary } from '../../../shared/components/document-history-panel/document-history-panel.component';
import { FilterPillComponent } from '../../../shared/components/filter-pill/filter-pill.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { RecordsSearchToolbarComponent } from '../../../shared/components/records-search-toolbar/records-search-toolbar.component';
import { RecordsTabItem } from '../../../shared/components/records-tabs/records-tabs.component';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { IconDropdownMenuComponent } from '../../../shared/ui/icon-dropdown-menu/icon-dropdown-menu.component';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { StatusTagComponent } from '../../../shared/ui/status-tag/status-tag.component';
import { SnackbarComponent } from '../../../shared/ui/snackbar/snackbar.component';
import { SideNavComponent } from '../../../shared/ui/side-nav/side-nav.component';
import { TextFieldComponent } from '../../../shared/ui/text-field/text-field.component';
import { TooltipDirective } from '../../../shared/ui/tooltip/tooltip.directive';
import { ColumnVisibilityPanelComponent, ColumnVisibilityPanelSection } from '../../../shared/ui/column-visibility-panel/column-visibility-panel.component';
import type { DocumentsRecordsColumn } from '../../../shared/types/documents-records.types';
import { ANIO_DEMO, fechaOperacionActual, nombreDemoVersion, normalizarProcesoDemo, presentarCodigoNombre, presentarDatoVersion, presentarProcesoVersion, PROCESO_ASIGNACION, PROCESOS_VERSIONES_DEMO } from './catalogo-versiones-demo.data';
import { CatalogConditionEditLockService } from '../../../core/state/catalog-condition-edit-lock.service';

type VersionRow = { id: number; anio: string; proceso: string; codigo: string; nombre: string; descripcion: string; editable: boolean; pliego: boolean; vigente: boolean; oficial: boolean; definitiva: boolean; disponible: boolean; estado: string; desde: string; hasta: string; auditadoEn: string; vinculada?: { anio: string; proceso: string; codigo: string; nombre: string; }; };
type VersionDocumentRow = { id: number; documento: string; numero: string; tipoAccion: string; estado: string; sistema: string; fecha: string; entidad: string; };
type ConditionKey = 'editable' | 'pliego' | 'vigente' | 'oficial' | 'definitiva' | 'disponible';
type ConditionDraft = Pick<VersionRow, ConditionKey>;
type CatalogFilters = { anio: string; proceso: string; codigo: string; nombre: string; estado: string; editable: string; pliego: string; vigente: string; oficial: string; definitiva: string; disponible: string; };
type FilterKey = 'anio' | 'proceso' | 'codigo' | 'nombre' | 'estado' | ConditionKey;

const CONDITION_KEYS: ConditionKey[] = ['editable', 'pliego', 'vigente', 'oficial', 'definitiva', 'disponible'];
const MENSAJE_INCOMPATIBILIDAD_EDITABLE = 'La propiedad Editable no puede estar marcada simultáneamente con Disponible, Oficial o Definitiva.';
const TODOS_FILTRO = 'todos';

/** Estado deliberadamente mínimo para iniciar una demostración nueva. */
const BASE_VERSION_ROWS: VersionRow[] = [
  { id: 1, anio: ANIO_DEMO, proceso: PROCESO_ASIGNACION, codigo: '1', nombre: nombreDemoVersion(ANIO_DEMO, PROCESO_ASIGNACION, '1')!, descripcion: 'Versión inicial del proceso.', editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false, estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 08:00' },
  { id: 2, anio: ANIO_DEMO, proceso: PROCESO_ASIGNACION, codigo: '2', nombre: nombreDemoVersion(ANIO_DEMO, PROCESO_ASIGNACION, '2')!, descripcion: 'Borrador para revisión.', editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false, estado: 'Activo', desde: '05/07/2026', hasta: '-', auditadoEn: '05/07/2026 09:00' },
  { id: 3, anio: ANIO_DEMO, proceso: PROCESO_ASIGNACION, codigo: '3', nombre: nombreDemoVersion(ANIO_DEMO, PROCESO_ASIGNACION, '3')!, descripcion: 'Versión conciliada.', editable: false, pliego: true, vigente: false, oficial: false, definitiva: false, disponible: false, estado: 'Activo', desde: '15/07/2026', hasta: '-', auditadoEn: '15/07/2026 10:00' },
  { id: 4, anio: ANIO_DEMO, proceso: PROCESO_ASIGNACION, codigo: '4', nombre: nombreDemoVersion(ANIO_DEMO, PROCESO_ASIGNACION, '4')!, descripcion: 'Versión aprobada.', editable: false, pliego: false, vigente: false, oficial: false, definitiva: false, disponible: false, estado: 'Activo', desde: '20/08/2026', hasta: '-', auditadoEn: '20/08/2026 11:00' },
];
const SESSION_STORAGE_KEY = 'siaf.catalogo-versiones.session.v1';
const FILTERS_STORAGE_KEY = 'siaf.catalogo-versiones.filters.v1';
const MIGRATABLE_LOCAL_STORAGE_KEYS = ['siaf.catalogo-versiones.demo.v2', 'siaf.catalogo-versiones.rows'];

@Component({
  selector: 'siaf-catalogo-versiones-bandeja',
  standalone: true,
  imports: [AlertComponent, BreadcrumbComponent, ButtonComponent, ColumnVisibilityPanelComponent, DocumentHistoryPanelComponent, FilterPillComponent, IconComponent, IconDropdownMenuComponent, ModalComponent, PageHeaderComponent, PaginationComponent, RecordsSearchToolbarComponent, SnackbarComponent, SideNavComponent, StatusTagComponent, TextFieldComponent, TooltipDirective],
  template: `
    <main class="min-h-[calc(100vh-56px)] overflow-x-hidden bg-[var(--sys-color-bg-surfaces-surface-lowest)] text-text">
      <div class="w-full">
        <siaf-breadcrumb [items]="breadcrumbs" [class.pointer-events-none]="condicionesEnEdicion()" [class.opacity-50]="condicionesEnEdicion()" [attr.aria-disabled]="condicionesEnEdicion() ? 'true' : null" />
        <siaf-page-header title="CONFIGURACIÓN DE VERSIONES POR PROCESO PRESUPUESTARIO" />
        <section class="w-full p-siaf-md">
          @if (false) {
            <article class="flex w-full min-w-0 flex-col rounded-siaf-md bg-surface">
              <header class="flex h-14 items-center px-siaf-md pt-siaf-md">
                <h2 class="m-0 text-base font-bold uppercase tracking-[0.02px] text-text">Documentos existentes</h2>
              </header>

              <div class="flex min-w-0 flex-col gap-siaf-xs p-siaf-md">
                <siaf-records-search-toolbar [value]="documentSearch()" placeholder="Buscar" (valueChange)="documentSearch.set($any($event))">
                  <ng-container actions>
                    <span class="inline-flex size-9 items-center justify-center text-text" role="img" aria-label="Agrupación"><siaf-icon name="layers" [size]="24" /></span>
                    <span class="inline-flex size-9 items-center justify-center text-text" role="img" aria-label="Favoritos"><siaf-icon name="star_border" [size]="24" /></span>
                    <siaf-icon-dropdown-menu icon="more_vert" ariaLabel="Más opciones" [items]="[]" />
                  </ng-container>
                </siaf-records-search-toolbar>

                <div class="flex flex-wrap items-center gap-siaf-xs" aria-label="Filtros de documentos">
                  <siaf-filter-pill label="Estado" [options]="documentStatusOptions" [selectedValue]="documentStatusFilter()" (selectedValueChange)="documentStatusFilter.set($event)" />
                  <siaf-filter-pill label="Tipo de acción" [options]="documentActionOptions" [selectedValue]="documentActionFilter()" (selectedValueChange)="documentActionFilter.set($event)" />
                  @if (documentExtraFilterVisible()) {
                    <siaf-filter-pill label="Sistema" [options]="documentSystemOptions" [selectedValue]="documentSystemFilter()" (selectedValueChange)="documentSystemFilter.set($event)" />
                  }
                  <siaf-icon-dropdown-menu icon="add" ariaLabel="Agregar filtro de documentos" [items]="documentAdditionalFilters" (selected)="agregarFiltroDocumento($event)" />
                </div>

                <div class="flex items-center justify-between px-siaf-sm py-siaf-xs">
                  <input class="size-4 accent-[var(--sys-color-icon-states-enabled)]" type="checkbox" aria-label="Seleccionar documentos" />
                  <span class="text-xs text-text-muted">1-{{ filteredDocuments().length }} de {{ filteredDocuments().length }}</span>
                </div>

                <div class="min-w-0 max-w-full overflow-x-auto rounded-siaf-sm" aria-label="Grilla de documentos">
                  <table class="w-[1120px] min-w-full border-collapse text-left text-sm">
                    <thead class="bg-surface-high text-[10px] font-bold uppercase text-text">
                      <tr class="h-10 border-b border-[var(--sys-color-divider-default)]">
                        <th class="w-12 px-siaf-sm"><span class="sr-only">Seleccionar</span></th>
                        <th class="w-[230px] px-siaf-md">Documento</th>
                        <th class="w-[90px] px-siaf-md">Número</th>
                        <th class="w-[130px] px-siaf-md">Tipo de acción</th>
                        <th class="w-[110px] px-siaf-md">Estado</th>
                        <th class="w-[130px] px-siaf-md">Sistema</th>
                        <th class="w-[140px] px-siaf-md">Fecha de registro</th>
                        <th class="w-[250px] px-siaf-md">Entidad</th>
                        <th class="w-12 px-siaf-sm"><span class="sr-only">Historial</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of filteredDocuments(); track row.id) {
                        <tr class="h-[58px] border-b border-[var(--sys-color-divider-default)] hover:bg-[var(--sys-color-bg-states-light-hover)]">
                          <td class="px-siaf-sm"><input class="size-4 accent-[var(--sys-color-icon-states-enabled)]" type="checkbox" [attr.aria-label]="'Seleccionar documento ' + row.numero" /></td>
                          <td class="px-siaf-md">{{ row.documento }}</td>
                          <td class="px-siaf-md">{{ row.numero }}</td>
                          <td class="px-siaf-md">{{ row.tipoAccion }}</td>
                          <td class="px-siaf-md"><span class="rounded-siaf-sm bg-[#2d877f] px-2 py-1 text-xs text-white">{{ row.estado }}</span></td>
                          <td class="px-siaf-md">{{ row.sistema }}</td>
                          <td class="px-siaf-md">{{ row.fecha }}</td>
                          <td class="whitespace-normal px-siaf-md leading-[normal]">{{ row.entidad }}</td>
                          <td class="px-siaf-sm text-center">
                            <button
                              class="inline-flex size-9 items-center justify-center rounded-siaf-sm text-text hover:bg-surface-muted"
                              type="button"
                              aria-label="Historial de documento"
                              siafTooltip="Historial de documento"
                              tooltipMode="always"
                              (click)="abrirHistorialDocumento(row)"
                            ><siaf-icon name="history" [size]="20" /></button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <siaf-pagination position="Bottom" [rowPage]="true" [page]="1" [pageSize]="25" [totalItems]="filteredDocuments().length" [totalPages]="1" />
              </div>
            </article>
          } @else {
          <article class="flex w-full min-w-0 flex-col rounded-siaf-md bg-surface p-siaf-md">
            <header class="flex items-center gap-siaf-md">
              <h2 class="m-0 text-base font-bold uppercase tracking-[0.02px] text-text">Versiones</h2>
              <siaf-button class="ml-auto" variant="accent" icon="add" [iconOnly]="true" ariaLabel="Registrar versión" [disabled]="condicionesEnEdicion()" (click)="crearVersion()" />
            </header>

            @if (errorCondiciones()) {
              <div class="mt-siaf-md">
                <siaf-alert tone="error" [title]="errorCondiciones()" [showClose]="true" (closed)="cerrarErrorCondiciones()" />
              </div>
            }

            <div class="mt-siaf-md flex min-w-0 flex-col">
              <siaf-records-search-toolbar [value]="search()" placeholder="Buscar" [disabled]="condicionesEnEdicion()" (valueChange)="actualizarBusqueda($any($event))">
                <ng-container actions>
                  <siaf-button variant="text" icon="filter_list" [iconOnly]="true" ariaLabel="Filtros" [activated]="filtrosPanelAbierto()" [disabled]="condicionesEnEdicion()" (click)="abrirFiltros()" />
                  <siaf-icon-dropdown-menu icon="more_vert" ariaLabel="Más opciones" [items]="optionsMenu" [disabled]="condicionesEnEdicion()" (selected)="manejarMasOpciones($event)" />
                </ng-container>
              </siaf-records-search-toolbar>

              @if (filtrosActivos().length) {
                <div class="mt-siaf-lg flex min-h-8 flex-wrap items-center gap-siaf-xs" [class.opacity-50]="condicionesEnEdicion()" aria-label="Filtros aplicados">
                  @for (filtro of filtrosActivos(); track filtro.key) {
                    <span class="inline-flex h-8 max-w-[34rem] min-w-0 items-center gap-siaf-xxs rounded-siaf-md border border-[var(--sys-color-border-states-enabled)] bg-surface px-siaf-xs py-siaf-xxs text-sm leading-normal text-text">
                      <span class="min-w-0 truncate" [siafTooltip]="filtro.label" tooltipMode="truncated">{{ filtro.label }}</span>
                      <button type="button" class="inline-flex size-5 shrink-0 items-center justify-center rounded-siaf-sm text-[var(--sys-color-icon-states-enabled)]" [attr.aria-label]="'Quitar filtro ' + filtro.label" [disabled]="condicionesEnEdicion()" (click)="quitarFiltroAplicado(filtro.key)">
                        <siaf-icon name="close" [size]="20" />
                      </button>
                    </span>
                  }
                  <div class="ml-auto">
                    <siaf-button variant="outline" size="sm" icon="delete" [disabled]="condicionesEnEdicion()" (click)="borrarFiltrosAplicados()">Borrar filtros</siaf-button>
                  </div>
                </div>
              }

              <!-- Solo esta caja admite scroll horizontal; no se propaga al shell ni a los controles. -->
              <div class="mt-siaf-lg min-w-0 max-w-full overflow-x-auto rounded-siaf-sm" aria-label="Grilla de versiones">
                <!-- La tabla llena el área disponible y conserva mínimos legibles.
                     Proceso y Nombre reciben prioridad; las columnas intermedias
                     se desplazan entre los bloques fijos de ambos extremos. -->
                <table class="versiones-grid w-full table-fixed border-collapse text-left text-sm" [style.min-width.px]="anchoGrillaPx()">
                  <!-- En una tabla fixed los anchos del segundo encabezado no determinan columnas: este colgroup es la fuente única de verdad. -->
                  <colgroup>
                    @if (columnaVisible('anio')) { <col [style.width.px]="58" /> }
                    @if (columnaVisible('proceso')) { <col [style.width.px]="285" /> }
                    @if (columnaVisible('codigo')) { <col [style.width.px]="68" /> }
                    @if (columnaVisible('nombre')) { <col [style.width.px]="315" /> }
                    @if (columnaVisible('descripcion')) { <col [style.width.px]="320" /> }
                    @for (condition of condicionesVisibles(); track condition) { <col [style.width.px]="anchoColumnaPropiedadPx(condition)" /> }
                    @for (column of vinculadasVisibles(); track column) { <col [style.width.px]="anchoColumnaVinculadaPx(column)" /> }
                    @if (columnaVisible('estado')) { <col [style.width.px]="130" /> }
                    @if (columnaVisible('desde')) { <col [style.width.px]="108" /> }
                    @if (columnaVisible('hasta')) { <col [style.width.px]="108" /> }
                    <col [style.width.px]="anchoColumnaAccionesPx" />
                  </colgroup>
                  <thead class="bg-surface-high text-[10px] font-bold uppercase text-text">
                    <tr class="h-10 border-b border-[var(--sys-color-divider-default)]">
                      @if (columnaVisible('anio')) { <th rowspan="2" class="columna-versiones-fija-izquierda overflow-hidden px-siaf-sm text-left" [style.left.px]="desplazamientoColumnaFija('anio')"><span class="block truncate whitespace-nowrap" siafTooltip="Año" tooltipMode="truncated">Año</span></th> } @if (columnaVisible('proceso')) { <th rowspan="2" class="columna-versiones-fija-izquierda overflow-hidden px-siaf-md text-left" [style.left.px]="desplazamientoColumnaFija('proceso')"><span class="block truncate whitespace-nowrap" siafTooltip="Proceso" tooltipMode="truncated">Proceso</span></th> } @if (columnaVisible('codigo')) { <th rowspan="2" class="columna-versiones-fija-izquierda overflow-hidden px-siaf-sm text-left" [style.left.px]="desplazamientoColumnaFija('codigo')"><span class="block whitespace-nowrap">Código</span></th> } @if (columnaVisible('nombre')) { <th rowspan="2" class="columna-versiones-fija-izquierda columna-versiones-fija-limite overflow-hidden px-siaf-md text-left" [style.left.px]="desplazamientoColumnaFija('nombre')"><span class="block truncate whitespace-nowrap" siafTooltip="Nombre" tooltipMode="truncated">Nombre</span></th> } @if (columnaVisible('descripcion')) { <th rowspan="2" class="overflow-hidden px-siaf-md text-left"><span class="block truncate whitespace-nowrap" siafTooltip="Descripción" tooltipMode="truncated">Descripción</span></th> }
                      @if (condicionesVisibles().length) { <th [attr.colspan]="condicionesVisibles().length" class="cabecera-propiedades-grupo overflow-hidden px-siaf-md text-center"><span class="block truncate whitespace-nowrap" siafTooltip="Propiedades de versión" tooltipMode="truncated">Propiedades de versión</span></th> }
                      @if (vinculadasVisibles().length) { <th [attr.colspan]="vinculadasVisibles().length" class="border-r border-[var(--sys-color-divider-strong)] px-siaf-md text-center"><span class="block truncate whitespace-nowrap" siafTooltip="Versión vinculada" tooltipMode="truncated">Versión vinculada</span></th> }
                      @if (vigenciaVisibles().length) { <th [attr.colspan]="vigenciaVisibles().length" class="cabecera-vigencia-grupo overflow-hidden px-siaf-md text-center"><span class="block truncate whitespace-nowrap" siafTooltip="Vigencia de versión" tooltipMode="truncated">Vigencia de versión</span></th> }
                      <th rowspan="2" class="acciones-versiones-fija acciones-versiones-cabecera cabecera-acciones-separador px-siaf-xs text-center" [style.width.px]="anchoColumnaAccionesPx"><span class="sr-only">Acciones</span></th>
                    </tr>
                    <tr class="h-10 border-b border-[var(--sys-color-divider-default)]">@for (condition of condicionesVisibles(); track condition) { <th class="px-siaf-xs text-center" [style.width.px]="anchoColumnaPropiedadPx(condition)" [class.cabecera-propiedades-inicio]="condition === condicionesVisibles()[0]"><span class="block whitespace-nowrap">{{ etiquetaColumna(condition) }}</span></th> } @for (column of vinculadasVisibles(); track column) { <th [class]="anchoColumnaVinculada(column)"><span class="block truncate whitespace-nowrap" [siafTooltip]="etiquetaColumna(column)" tooltipMode="truncated">{{ etiquetaColumna(column) }}</span></th> } @for (column of vigenciaVisibles(); track column) { <th class="overflow-hidden px-siaf-sm text-left" [style.width.px]="anchoColumnaVigenciaPx(column)" [class.cabecera-vigencia-inicio]="column === vigenciaVisibles()[0]"><span class="block truncate whitespace-nowrap" [siafTooltip]="etiquetaColumna(column)" tooltipMode="truncated">{{ etiquetaColumna(column) }}</span></th> }</tr>
                  </thead>
                  <tbody>
                    @for (row of filasPaginadas(); track row.id) {
                      <tr class="h-[58px] cursor-pointer border-b border-[var(--sys-color-divider-default)] hover:bg-[var(--sys-color-bg-states-light-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--sys-color-border-states-focus)]" [class.condiciones-en-edicion]="esEdicionCondiciones(row.id)" [class.fila-bloqueada]="condicionesEnEdicion() && !esEdicionCondiciones(row.id)" role="button" [tabindex]="condicionesEnEdicion() ? -1 : 0" [attr.aria-disabled]="condicionesEnEdicion() && !esEdicionCondiciones(row.id) ? 'true' : null" [attr.aria-label]="'Editar versión ' + row.codigo" (click)="editarVersion(row)" (keydown.enter)="editarVersion(row)" (keydown.space)="$event.preventDefault(); editarVersion(row)">
                        @if (columnaVisible('anio')) { <td class="columna-versiones-fija-izquierda px-siaf-sm" [style.left.px]="desplazamientoColumnaFija('anio')">{{ presentarDato(row.anio) }}</td> }
                        @if (columnaVisible('proceso')) { <td class="columna-versiones-fija-izquierda whitespace-normal px-siaf-sm leading-[normal]" [style.left.px]="desplazamientoColumnaFija('proceso')">{{ presentarProceso(row.proceso) }}</td> }
                        @if (columnaVisible('codigo')) { <td class="columna-versiones-fija-izquierda px-siaf-sm" [style.left.px]="desplazamientoColumnaFija('codigo')">{{ row.codigo }}</td> }
                        @if (columnaVisible('nombre')) { <td class="columna-versiones-fija-izquierda columna-versiones-fija-limite whitespace-normal px-siaf-sm leading-[normal]" [style.left.px]="desplazamientoColumnaFija('nombre')">{{ presentarDato(row.nombre) }}</td> }
                        @if (columnaVisible('descripcion')) {
                          <td class="px-siaf-sm align-top">
                            <span class="descripcion-resumida" [siafTooltip]="presentarDato(row.descripcion)" tooltipMode="truncated">{{ presentarDato(row.descripcion) }}</span>
                          </td>
                        }
                        @for (condition of condicionesVisibles(); track condition) {
                          <td class="px-siaf-xs align-middle text-center" [class.condicion-divider-inicio]="condition === 'editable'" [class.condicion-divider-fin]="condition === 'disponible'">
                            <div class="flex min-h-4 items-center justify-center">
                              <input
                                class="size-4 accent-[var(--sys-color-icon-states-enabled)]"
                                [class.cursor-pointer]="esEdicionCondiciones(row.id)"
                                type="checkbox"
                                [checked]="esEdicionCondiciones(row.id) ? valorCondicionEnEdicion(condition) : $any(row)[condition]"
                                [disabled]="!esEdicionCondiciones(row.id) || guardandoCondiciones()"
                                [attr.aria-label]="etiquetaColumna(condition) + ' para versión ' + row.codigo"
                                (click)="$event.stopPropagation()"
                                (change)="actualizarCondicionDeFila(row, condition, $event)"
                              />
                            </div>
                          </td>
                        }
                        @for (column of vinculadasVisibles(); track column) {
                          <td [class]="claseCeldaVinculada(column)">
                            @if (column === 'vinculadaNombre') {
                              <span class="vinculada-nombre-resumido" [siafTooltip]="presentarValorVinculado(row, column)" tooltipMode="always">{{ presentarValorVinculado(row, column) }}</span>
                            } @else {
                              {{ presentarValorVinculado(row, column) }}
                            }
                          </td>
                        }
                        @if (columnaVisible('estado')) { <td class="px-siaf-sm"><siaf-status-tag [tone]="row.estado === 'Inactivo' ? 'default' : 'info'" appearance="soft" size="small" [icon]="row.estado === 'Inactivo' ? 'info' : 'check_circle'">{{ presentarDato(row.estado) }}</siaf-status-tag></td> } @if (columnaVisible('desde')) { <td class="px-siaf-sm">{{ row.desde }}</td> } @if (columnaVisible('hasta')) { <td class="px-siaf-sm text-center">{{ row.hasta }}</td> }
                        <td class="acciones-versiones-fija px-siaf-xs" [style.width.px]="anchoColumnaAccionesPx">
                          <div class="flex items-center justify-center gap-1">
                            @if (esEdicionCondiciones(row.id)) {
                              <siaf-button
                                variant="text"
                                size="sm"
                                icon="close"
                                [iconOnly]="true"
                                ariaLabel="Cancelar"
                                siafTooltip="Cancelar"
                                tooltipMode="always"
                                [disabled]="guardandoCondiciones()"
                                (click)="alternarEdicionCondiciones(row, $event)"
                              />
                              <siaf-button
                                variant="text"
                                size="sm"
                                icon="check"
                                [iconOnly]="true"
                                ariaLabel="Aceptar"
                                siafTooltip="Aceptar"
                                tooltipMode="always"
                                [loading]="guardandoCondiciones() && filaGuardandoCondiciones() === row.id"
                                [disabled]="!puedeGrabarCondiciones(row) || (guardandoCondiciones() && filaGuardandoCondiciones() !== row.id)"
                                (click)="solicitarGrabacionCondiciones(row, $event)"
                              />
                            } @else {
                              <siaf-button
                                variant="text"
                                size="sm"
                                icon="app_registration"
                                [iconOnly]="true"
                                ariaLabel="Editar Propiedades de Versión"
                                siafTooltip="Editar Propiedades de Versión"
                                tooltipMode="always"
                                [disabled]="!puedeEditarCondiciones(row)"
                                (click)="alternarEdicionCondiciones(row, $event)"
                              />
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <siaf-pagination position="Bottom" [rowPage]="true" [disabled]="condicionesEnEdicion()" [page]="pagina()" [pageSize]="filasPorPagina()" [rowsPerPage]="filasPorPagina()" [totalItems]="persistedFilteredRows().length" [totalPages]="totalPaginas()" (previous)="cambiarPagina(-1)" (next)="cambiarPagina(1)" (rowsPerPageChange)="cambiarFilasPorPagina($event)" />
            </div>
          </article>
          }
        </section>
      </div>
      <siaf-side-nav
        title="Búsqueda"
        [open]="filtrosPanelAbierto()"
        confirmLabel="Aplicar"
        [confirmDisabled]="false"
        (confirmed)="aplicarFiltros()"
        (canceled)="descartarCambiosFiltros()"
        (closed)="cerrarFiltros()"
      >
        <div class="grid gap-siaf-lg">
          <siaf-input type="select" label="Año" [autoSuccess]="false" [options]="opcionesAnio()" [value]="anioFiltro()" (valueChange)="anioFiltro.set($any($event))" />
          <siaf-input class="catalogo-versiones-valor-input" type="select" label="Proceso" [autoSuccess]="false" [options]="opcionesProceso" [value]="procesoFiltro()" (valueChange)="cambiarProcesoFiltro($any($event))" />
          <siaf-input class="catalogo-versiones-valor-input" type="digits" label="Código" [autoSuccess]="false" [value]="codigoFiltro()" (valueChange)="cambiarCodigoFiltro($any($event))" />
          <siaf-input class="catalogo-versiones-valor-input" type="text" label="Nombre" [autoSuccess]="false" [value]="nombreFiltro()" (valueChange)="cambiarNombreFiltro($any($event))" />
          <siaf-input class="catalogo-versiones-valor-input" type="select" label="Estado" [autoSuccess]="false" [options]="opcionesEstado" [value]="estadoFiltro()" (valueChange)="estadoFiltro.set($any($event))" />

          <section class="grid gap-siaf-md">
            <h3 class="m-0 text-[10px] font-medium uppercase text-text-muted">Propiedades de versión</h3>
            <siaf-input type="select" label="Editable" [autoSuccess]="false" [options]="opcionesCondicion" [value]="editableFiltro()" (valueChange)="editableFiltro.set($any($event))" />
            <siaf-input type="select" label="Registro del Pliego" [autoSuccess]="false" [options]="opcionesCondicion" [value]="pliegoFiltro()" (valueChange)="pliegoFiltro.set($any($event))" />
            <siaf-input type="select" label="Vigente" [autoSuccess]="false" [options]="opcionesCondicion" [value]="vigenteFiltro()" (valueChange)="vigenteFiltro.set($any($event))" />
            <siaf-input type="select" label="Oficial" [autoSuccess]="false" [options]="opcionesCondicion" [value]="oficialFiltro()" (valueChange)="oficialFiltro.set($any($event))" />
            <siaf-input type="select" label="Definitiva" [autoSuccess]="false" [options]="opcionesCondicion" [value]="definitivaFiltro()" (valueChange)="definitivaFiltro.set($any($event))" />
            <siaf-input type="select" label="Disponible" [autoSuccess]="false" [options]="opcionesCondicion" [value]="disponibleFiltro()" (valueChange)="disponibleFiltro.set($any($event))" />
          </section>
        </div>
      </siaf-side-nav>
      <siaf-column-visibility-panel
        [open]="columnasPanelAbierto()"
        title="COLUMNAS VISIBLES"
        selectAllLabel="Seleccionar todas"
        [allSelected]="todasColumnasSeleccionadas()"
        [allIndeterminate]="columnasParcialmenteSeleccionadas()"
        [dirty]="columnasPanelModificado()"
        [catalogLayout]="true"
        [individualColumns]="columnasIndividuales"
        [sections]="seccionesColumnas"
        [isColumnVisible]="columnaBorradorVisible"
        [isSectionSelected]="seccionColumnasSeleccionada"
        [isSectionIndeterminate]="seccionColumnasParcial"
        (closed)="cerrarPanelColumnas()"
        (reset)="restablecerColumnas()"
        (applied)="aplicarColumnas()"
        (toggleAll)="seleccionarTodasColumnas($event)"
        (toggleColumn)="alternarColumna($event.key, $event.event)"
        (toggleSection)="alternarSeccionColumnas($event.section, $event.event)"
      />
      <siaf-document-history-panel
        [open]="documentHistoryOpen()"
        [summary]="documentHistorySummary()"
        (closed)="documentHistoryOpen.set(false)"
      />
      <siaf-modal
        [open]="confirmacionGrabacionAbierta()"
        variant="custom"
        title="¿Grabar versión?"
        description="El registro se grabará."
        illustrationSrc="assets/figma/modals/save_1.svg"
        [showIllustration]="true"
        (confirmed)="confirmarGrabacionEdicion()"
        (canceled)="cerrarConfirmacionGrabacion()"
        (closed)="cerrarConfirmacionGrabacion()"
      />
      <siaf-modal
        [open]="confirmacionReinicioDemoAbierta()"
        variant="custom"
        title="¿Reiniciar demo?"
        description="Se eliminarán los registros guardados de este catálogo y se restaurarán los cuatro registros base."
        cancelLabel="Cancelar"
        confirmLabel="Reiniciar"
        confirmVariant="primary"
        (confirmed)="confirmarReinicioDemo()"
        (canceled)="cerrarConfirmacionReinicioDemo()"
        (closed)="cerrarConfirmacionReinicioDemo()"
      />
      <siaf-modal
        [open]="confirmacionCancelacionFilaAbierta()"
        variant="custom"
        [title]="tituloConfirmacionCancelacionFila()"
        description="Se perderán los datos ingresados."
        cancelLabel="Cancelar"
        confirmLabel="Aceptar"
        confirmVariant="primary"
        (confirmed)="confirmarCancelacionFila()"
        (canceled)="cerrarConfirmacionCancelacionFila()"
        (closed)="cerrarConfirmacionCancelacionFila()"
      />
      <siaf-modal
        [open]="confirmacionCancelacionCondicionesAbierta()"
        variant="custom"
        title="¿Está seguro(a) de cancelar la edición?"
        description="Se perderán los cambios realizados."
        cancelLabel="Cancelar"
        confirmLabel="Aceptar"
        confirmVariant="primary"
        (confirmed)="confirmarCancelacionCondiciones()"
        (canceled)="cerrarConfirmacionCancelacionCondiciones()"
        (closed)="cerrarConfirmacionCancelacionCondiciones()"
      />
      <siaf-modal
        [open]="confirmacionGrabacionCondicionesAbierta()"
        variant="custom"
        title="¿Está seguro(a) de grabar los cambios en las propiedades de versión?"
        description=""
        cancelLabel="Cancelar"
        confirmLabel="Aceptar"
        confirmVariant="primary"
        (confirmed)="confirmarGrabacionCondiciones()"
        (canceled)="cerrarConfirmacionGrabacionCondiciones()"
        (closed)="cerrarConfirmacionGrabacionCondiciones()"
      />
      @if (snackbarVisible()) {
        <div
          class="fixed inset-0 z-40"
          aria-hidden="true"
          (click)="cerrarSnackbarPorClicExterno($event)"
        ></div>
      }
      <div class="fixed bottom-siaf-lg left-1/2 z-50 w-[calc(100%-32px)] max-w-[430px] -translate-x-1/2">
        <siaf-snackbar
          [open]="snackbarVisible()"
          tone="success"
          [message]="mensajeSnackbar()"
          (closed)="snackbarVisible.set(false)"
        />
      </div>
    </main>
  `,
  styles: `
    .descripcion-resumida {
      display: -webkit-box;
      max-width: 288px;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    .descripcion-disparador {
      cursor: pointer;
      border: 0;
      background: transparent;
      padding: 0;
      text-align: left;
      color: inherit;
      font: inherit;
    }

    .descripcion-disparador:focus-visible {
      outline: 2px solid var(--sys-color-border-states-focus);
      outline-offset: 2px;
      border-radius: var(--sys-radius-sm, 4px);
    }

    .descripcion-completa-popover {
      margin: 0;
      max-height: 280px;
      overflow-y: auto;
      white-space: pre-wrap;
      user-select: text;
      line-height: 1.45;
    }

    .vinculada-nombre-resumido {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-height: 1.35;
      overflow-wrap: anywhere;
    }

    /* Figma: divider-strong de 1 px, Inside, sólo en izquierda e inferior.
       El límite de cada grupo lo aporta el inicio del siguiente para evitar
       bordes dobles en cabeceras contiguas. */
    .versiones-grid thead .cabecera-propiedades-grupo,
    .versiones-grid thead .cabecera-vigencia-grupo {
      border-bottom: 1px solid var(--sys-color-divider-strong) !important;
    }

    .versiones-grid thead .cabecera-propiedades-grupo,
    .versiones-grid thead .cabecera-propiedades-inicio,
    .versiones-grid thead .cabecera-vigencia-grupo,
    .versiones-grid thead .cabecera-vigencia-inicio,
    .versiones-grid thead .cabecera-acciones-separador {
      border-left: 1px solid var(--sys-color-divider-strong) !important;
    }

    .condicion-divider-inicio {
      border-left: 1px solid var(--sys-color-divider-default) !important;
    }

    .condicion-divider-fin {
      border-right: 1px solid var(--sys-color-divider-default) !important;
    }

    /* Las cuatro primeras columnas constituyen el contexto del registro y se
       mantienen a la vista. Los offsets se calculan desde TypeScript usando
       los anchos reales y las columnas visibles. */
    .columna-versiones-fija-izquierda {
      position: sticky;
      z-index: 3;
      background-color: #fff !important;
      isolation: isolate;
      overflow: visible;
    }

    .versiones-grid thead .columna-versiones-fija-izquierda {
      z-index: 6;
      background-color: #e0e0e0 !important;
    }

    .columna-versiones-fija-limite {
      /* Espejo de la proyección de Acciones: esta capa se extiende a la
         derecha y cubre visualmente el contenido que se desplaza por debajo
         del bloque fijo izquierdo. */
    }

    .columna-versiones-fija-limite::after {
      content: '';
      position: absolute;
      z-index: 0;
      top: 0;
      bottom: 0;
      right: -20px;
      width: 20px;
      pointer-events: none;
      background: linear-gradient(to right, rgb(0 0 0 / 0.18), rgb(0 0 0 / 0.08) 38%, transparent 100%);
    }

    .columna-versiones-fija-limite > * {
      position: relative;
      z-index: 1;
    }

    /* La última columna se mantiene dentro del scroll de la tabla, pero su
       propia superficie es siempre sólida para tapar por completo las demás
       columnas cuando pasan por debajo. */
    .acciones-versiones-fija {
      position: sticky;
      right: 0;
      width: 104px;
      min-width: 104px;
      max-width: 104px;
      z-index: 2;
      background-color: #fff !important;
      /* Effects/elevation/e12 del UI Kit, expuesto como sombra CSS. El clip
         conserva sólo la proyección izquierda para separar la columna fija
         sin oscurecer los divisores horizontales. */
      box-shadow: var(--sys-shadow-elevation-12);
      clip-path: inset(0 0 0 -20px);
      isolation: isolate;
      overflow: visible;
    }

    /* En una tabla con border-collapse el box-shadow de una celda sticky se
       compone debajo de las celdas vecinas. Esta capa reproduce la proyección
       lateral de Elevation 12 por encima del contenido desplazable, sin
       capturar eventos ni agregar una sombra inferior a cada fila. */
    .acciones-versiones-fija::before {
      content: '';
      position: absolute;
      z-index: 0;
      top: 0;
      bottom: 0;
      left: -20px;
      width: 20px;
      pointer-events: none;
      background: linear-gradient(to left, rgb(0 0 0 / 0.18), rgb(0 0 0 / 0.08) 38%, transparent 100%);
    }

    .acciones-versiones-fija > * {
      position: relative;
      z-index: 1;
    }

    .acciones-versiones-cabecera {
      z-index: 5;
      background-color: #e0e0e0 !important;
      box-shadow: inset 0 -1px 0 var(--sys-color-divider-strong), var(--sys-shadow-elevation-12);
    }

    .versiones-grid tbody tr:hover > td {
      background-color: #f7f7f7;
    }

    .versiones-grid tbody tr:hover > td.columna-versiones-fija-izquierda {
      background-color: #f7f7f7 !important;
    }

    .versiones-grid tbody tr.condiciones-en-edicion > td,
    .versiones-grid tbody tr.condiciones-en-edicion:hover > td {
      background-color: #e8f1fa;
    }

    .versiones-grid tbody tr.condiciones-en-edicion > td.columna-versiones-fija-izquierda,
    .versiones-grid tbody tr.condiciones-en-edicion:hover > td.columna-versiones-fija-izquierda {
      background-color: #e8f1fa !important;
    }

    .versiones-grid tbody tr.fila-bloqueada {
      cursor: not-allowed;
      opacity: 0.48;
    }

    .versiones-grid tbody tr.fila-bloqueada:hover > td {
      background-color: transparent;
    }

    .versiones-grid tbody tr:hover > td.acciones-versiones-fija {
      background-color: #f7f7f7 !important;
    }

    .versiones-grid tbody tr.condiciones-en-edicion > td.acciones-versiones-fija,
    .versiones-grid tbody tr.condiciones-en-edicion:hover > td.acciones-versiones-fija {
      background-color: #e8f1fa !important;
    }

    :host ::ng-deep siaf-input.version-vinculada-codigo {
      display: block;
      width: 100%;
      min-width: 0;
    }

    /* Valores del filtro: la transformación es visual y no toca el signal
       que usa el filtrado ni los valores persistidos. */
    :host ::ng-deep siaf-input.catalogo-versiones-valor-input input {
      text-transform: uppercase;
    }

    :host ::ng-deep siaf-breadcrumb nav,
    :host ::ng-deep siaf-page-header header {
      padding-left: var(--sys-padding-base-md, 16px);
      padding-right: var(--sys-padding-base-md, 16px);
    }

    :host ::ng-deep siaf-breadcrumb nav {
      height: auto;
      min-height: 40px;
      padding-top: var(--sys-padding-base-md, 16px);
      padding-bottom: var(--sys-padding-base-md, 16px);
    }

    :host ::ng-deep siaf-page-header header {
      padding-top: var(--sys-padding-base-md, 16px);
      padding-bottom: var(--sys-padding-base-md, 16px);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoVersionesBandejaComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly conditionEditLock = inject(CatalogConditionEditLockService);
  // La bandeja inicia mostrando solo las versiones activas. «Todos» expone
  // también las bajas lógicas sin perder sus fechas ni demás datos.
  readonly search = signal(''); readonly estado = signal('Activo'); readonly anio = signal(ANIO_DEMO); readonly snackbarVisible = signal(false); readonly selectedIds = signal<Set<number>>(new Set());
  readonly pagina = signal(1);
  readonly filasPorPagina = signal(10);
  readonly filtrosPanelAbierto = signal(false);
  readonly activeTab = signal<'documents' | 'records'>(history.state?.['activeTab'] === 'records' ? 'records' : 'documents');
  readonly documentSearch = signal('');
  readonly documentStatusFilter = signal('');
  readonly documentActionFilter = signal('');
  readonly documentSystemFilter = signal('');
  readonly documentExtraFilterVisible = signal(false);
  readonly recordExtraFilterVisible = signal(false);
  readonly documentHistoryOpen = signal(false);
  readonly documentHistorySummary = signal<DocumentHistorySummary>({ solicitudId: '', document: '', number: '', actionType: '' });
  readonly editingId = signal<number | null>(null);
  readonly draft = signal<VersionRow | null>(null);
  readonly filaNueva = signal<VersionRow | null>(null);
  readonly confirmacionGrabacionAbierta = signal(false);
  readonly confirmacionReinicioDemoAbierta = signal(false);
  readonly confirmacionCancelacionFilaAbierta = signal(false);
  readonly confirmacionCancelacionCondicionesAbierta = signal(false);
  readonly confirmacionGrabacionCondicionesAbierta = signal(false);
  readonly descripcionPopoverId = signal<number | null>(null);
  readonly editError = signal('');
  readonly filaEditandoCondiciones = signal<number | null>(null);
  readonly condicionesEnEdicion = computed(() => this.filaEditandoCondiciones() !== null);
  readonly borradorCondiciones = signal<ConditionDraft | null>(null);
  readonly guardandoCondiciones = signal(false);
  readonly filaGuardandoCondiciones = signal<number | null>(null);
  readonly errorCondiciones = signal('');
  readonly columnasPanelAbierto = signal(false);
  readonly columnasExtendidas = signal(true);
  // La información de versión vinculada es opcional en la grilla. Se habilita
  // explícitamente desde «Más opciones» para evitar reservar columnas vacías.
  readonly columnasBorrador = signal<Set<string>>(new Set(['anio', 'proceso', 'codigo', 'nombre', 'editable', 'pliego', 'vigente', 'oficial', 'definitiva', 'disponible', 'estado', 'desde', 'hasta']));
  readonly columnasVisibles = signal<Set<string>>(new Set(this.columnasBorrador()));
  private readonly columnasIniciales = new Set(['anio', 'proceso', 'codigo', 'nombre', 'editable', 'pliego', 'vigente', 'oficial', 'definitiva', 'disponible', 'estado', 'desde', 'hasta']);
  // Los controles del panel son un borrador. Los filtros aplicados se guardan
  // por separado para que la grilla cambie exclusivamente al pulsar «Aplicar».
  readonly anioFiltro = signal(ANIO_DEMO); readonly procesoFiltro = signal(PROCESO_ASIGNACION); readonly codigoFiltro = signal(''); readonly nombreFiltro = signal(''); readonly estadoFiltro = signal('Activo'); readonly editableFiltro = signal(''); readonly pliegoFiltro = signal(''); readonly vigenteFiltro = signal(''); readonly oficialFiltro = signal(''); readonly definitivaFiltro = signal(''); readonly disponibleFiltro = signal('');
  readonly procesoAplicado = signal(PROCESO_ASIGNACION); readonly codigoAplicado = signal(''); readonly nombreAplicado = signal(''); readonly editableAplicado = signal(''); readonly pliegoAplicado = signal(''); readonly vigenteAplicado = signal(''); readonly oficialAplicado = signal(''); readonly definitivaAplicado = signal(''); readonly disponibleAplicado = signal('');
  readonly mensajeSnackbar = signal('');
  readonly tituloConfirmacionCancelacionFila = computed(() => this.editingId() !== null && this.esFilaNueva(this.editingId()!) ? '¿Está seguro(a) de cancelar el registro?' : '¿Está seguro(a) de cancelar la edición?');
  readonly breadcrumbs = [
    { label: 'Inicio', href: '/panel' },
    { label: 'Clasificadores y catálogos' },
    { label: 'Catálogos' },
    { label: 'Catálogo de Versiones por Proceso Presupuestario', href: '/procesos/catalogo-versiones' },
    { label: 'Configuración de versiones por proceso presupuestario' },
  ];
  /** Esta pantalla representa el listado de registros; no crea documentos desde el catálogo. */
  readonly tabsItems: RecordsTabItem[] = [{ id: 'documents', label: 'Documentos' }, { id: 'records', label: 'Registros' }];
  readonly optionsMenu = [{ label: 'Columnas visibles', value: 'columns', divider: true }, { label: 'Reiniciar demo', value: 'reset-demo', icon: 'restart_alt' }];
  readonly documentStatusOptions = [{ label: 'Aceptado', value: 'Aceptado' }];
  readonly documentActionOptions = [{ label: 'Creación', value: 'Creación' }];
  readonly documentSystemOptions = [{ label: 'Presupuesto', value: 'Presupuesto' }];
  readonly documentAdditionalFilters = [{ label: 'Sistema', value: 'system' }];
  readonly recordStatusOptions = [{ label: 'Todos', value: 'todos' }, { label: 'Activo', value: 'Activo' }, { label: 'Inactivo', value: 'Inactivo' }];
  readonly recordYearOptions = computed(() => [...new Set(this.displayedRows().map(row => row.anio))].map(year => ({ label: year, value: year })));
  readonly recordProcessOptions = computed(() => [...new Set(this.displayedRows().map(row => row.proceso))].map(process => ({ label: process, value: process })));
  readonly recordAdditionalFilters = [{ label: 'Proceso', value: 'process' }];
  readonly columnasIndividuales = this.columnas(['anio', 'Año'], ['proceso', 'Proceso'], ['codigo', 'Código'], ['nombre', 'Nombre'], ['descripcion', 'Descripción']);
  readonly seccionesColumnas: ColumnVisibilityPanelSection[] = [
    { label: 'Propiedades de versión', collapsible: true, columns: this.columnas(['editable', 'Editable'], ['pliego', 'Registro del Pliego'], ['vigente', 'Vigente'], ['oficial', 'Oficial'], ['definitiva', 'Definitiva'], ['disponible', 'Disponible']) },
    { label: 'Versión vinculada', collapsible: true, selectionMode: 'grouped', columns: this.columnas(['vinculadaAnio', 'Año'], ['vinculadaProceso', 'Proceso'], ['vinculadaCodigo', 'Código'], ['vinculadaNombre', 'Nombre']) },
    { label: 'Vigencia de versión', collapsible: true, columns: this.columnas(['estado', 'Estado'], ['desde', 'Fecha desde'], ['hasta', 'Fecha hasta']) }
  ];
  /** Los ejercicios disponibles se derivan de los registros vigentes de la sesión. */
  readonly opcionesAnio = computed(() => [
    { label: 'TODOS', value: TODOS_FILTRO },
    ...[...new Set(this.rows().map(row => row.anio))]
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map(anio => ({ label: anio, value: anio })),
  ]);
  /** RN-GEN-002: PMP padre se conserva como dato, pero no es un filtro seleccionable. */
  readonly procesosFiltroSeleccionables = PROCESOS_VERSIONES_DEMO.filter(proceso => proceso.id !== 'pmp');
  readonly opcionesProceso = [
    { label: 'TODOS', value: TODOS_FILTRO },
    ...this.procesosFiltroSeleccionables.map(proceso => ({ label: presentarCodigoNombre(proceso.codigo, proceso.nombre), value: `${proceso.codigo} ${proceso.nombre}` })),
  ];
  readonly opcionesProcesoEdicion = PROCESOS_VERSIONES_DEMO.map(proceso => ({ label: presentarCodigoNombre(proceso.codigo, proceso.nombre), value: `${proceso.codigo} ${proceso.nombre}` }));
  readonly opcionesEstado = [{ label: 'TODOS', value: TODOS_FILTRO }, { label: 'ACTIVO', value: 'Activo' }, { label: 'INACTIVO', value: 'Inactivo' }];
  readonly opcionesEstadoEdicion = [{ label: 'ACTIVO', value: 'Activo' }, { label: 'INACTIVO', value: 'Inactivo' }];
  readonly opcionesCondicion = [{ label: 'TODOS', value: TODOS_FILTRO }, { label: 'SÍ', value: 'true' }, { label: 'NO', value: 'false' }];
  readonly rows = signal<VersionRow[]>(structuredClone(BASE_VERSION_ROWS));
  constructor() {
    this.title.setTitle('Catálogo de Versiones · SIAF-RP');
    try {
      const filasSesion = this.leerFilasPersistidas();
      if (Array.isArray(filasSesion) && filasSesion.length >= BASE_VERSION_ROWS.length) {
        // Migra los nombres solicitados sin eliminar ni duplicar los registros
        // creados durante la demostración ni alterar sus demás datos.
        const normalizadas = this.normalizarEscenarioDemo((filasSesion as VersionRow[]).map(row =>
          (row.id === 1 || row.id === 3) ? { ...row, editable: false } : row
        ));
        this.rows.set(normalizadas);
        this.persistirRows(normalizadas);
      } else {
        // Deja los cuatro registros base disponibles también para el formulario
        // de creación, que calcula su correlativo desde la sesión.
        this.persistirRows(this.rows());
      }
    } catch { /* Sin sesión previa, se conservan los cuatro registros iniciales. */ }

    this.restaurarFiltrosDeSesion();

    const registroDevuelto = history.state?.['registroVersion'] as VersionRow | undefined;
    if (registroDevuelto) {
      // El registro devuelto por el formulario llega después de cargar la sesión.
      // Debe recibir la misma normalización para no reintroducir una vigencia activa
      // con fecha de cierre persistida.
      const registro = this.normalizarEscenarioDemo([registroDevuelto])[0];
      this.rows.update(rows => {
        const index = rows.findIndex(row => row.id === registro.id);
        return index >= 0 ? rows.map(row => row.id === registro.id ? registro : row) : [...rows, registro];
      });
      this.mensajeSnackbar.set(history.state?.['mensajeResultado'] ?? (history.state?.['edicionVersion'] ? 'Registro actualizado con éxito' : 'Registro agregado con éxito'));
      this.snackbarVisible.set(true);
      this.persistirRows();
      // El retorno de una alta es el único punto que reemplaza el proceso
      // filtrado. Las ediciones, cancelaciones y validaciones fallidas no
      // llevan un registro de vuelta y por lo tanto no alteran la búsqueda.
      if (!history.state?.['edicionVersion']) this.aplicarFiltrosDeRegistro(registro.anio, registro.proceso);
    }
  }
  ngOnDestroy(): void {
    this.conditionEditLock.setLocked(false);
  }
  readonly documents: VersionDocumentRow[] = [
    { id: 4, documento: 'Documento autogenerado', numero: '0004', tipoAccion: 'Creación', estado: 'Aceptado', sistema: 'Presupuesto', fecha: '15/06/2024', entidad: '009 Ministerio de Economía y Finanzas' },
    { id: 3, documento: 'Documento autogenerado', numero: '0003', tipoAccion: 'Creación', estado: 'Aceptado', sistema: 'Presupuesto', fecha: '20/01/2024', entidad: '009 Ministerio de Economía y Finanzas' },
    { id: 2, documento: 'Documento autogenerado', numero: '0002', tipoAccion: 'Creación', estado: 'Aceptado', sistema: 'Presupuesto', fecha: '15/12/2023', entidad: '009 Ministerio de Economía y Finanzas' },
    { id: 1, documento: 'Documento autogenerado', numero: '0001', tipoAccion: 'Creación', estado: 'Aceptado', sistema: 'Presupuesto', fecha: '20/11/2023', entidad: '009 Ministerio de Economía y Finanzas' },
  ];
  readonly filteredDocuments = computed(() => {
    const term = this.documentSearch().trim().toLowerCase();
    return this.documents.filter(row =>
      (!term || Object.values(row).some(value => String(value).toLowerCase().includes(term)))
      && (!this.documentStatusFilter() || row.estado === this.documentStatusFilter())
      && (!this.documentActionFilter() || row.tipoAccion === this.documentActionFilter())
      && (!this.documentSystemFilter() || row.sistema === this.documentSystemFilter())
    );
  });
  readonly displayedRows = computed(() => {
    const rows = this.rows().slice().reverse();
    return this.filaNueva() ? [this.filaNueva()!, ...rows] : rows;
  });
  readonly opcionesVinculadaAnio = computed(() => this.opcionesVinculadas(this.displayedRows().map(row => row.vinculada?.anio)));
  readonly opcionesVinculadaProceso = computed(() => this.opcionesVinculadas(this.displayedRows().map(row => row.vinculada?.proceso)));
  readonly opcionesVinculadaCodigo = computed(() => this.opcionesVinculadas(this.displayedRows().map(row => row.vinculada?.codigo)));
  readonly opcionesVinculadaNombre = computed(() => this.opcionesVinculadas(this.displayedRows().map(row => row.vinculada?.nombre)));
  readonly filteredRows = computed(() => {
    const term = this.search().toLowerCase();
    const condicion = (valor: boolean, filtro: string) => !filtro || filtro === TODOS_FILTRO || String(valor) === filtro;
    return this.displayedRows().filter(row =>
      (!term || Object.values(row).some(valor => String(valor).toLowerCase().includes(term)))
      // La vista inicial se configura explícitamente con «Activo». Cuando se
      // retira el chip de Estado, el valor queda vacío y ya no debe restringir
      // la grilla: equivale a «Todos», sin volver a aplicar el valor inicial.
      && (!this.estado() || this.estado() === TODOS_FILTRO || row.estado === this.estado())
      && (!this.anio() || this.anio() === TODOS_FILTRO || row.anio === this.anio())
      && (!this.procesoAplicado() || this.procesoAplicado() === TODOS_FILTRO || row.proceso === this.procesoAplicado())
      && (!this.codigoAplicado() || row.codigo === this.codigoAplicado())
      && (!this.nombreAplicado() || row.nombre.toLocaleLowerCase().includes(this.nombreAplicado().trim().toLocaleLowerCase()))
      && condicion(row.editable, this.editableAplicado())
      && condicion(row.pliego, this.pliegoAplicado())
      && condicion(row.vigente, this.vigenteAplicado())
      && condicion(row.oficial, this.oficialAplicado())
      && condicion(row.definitiva, this.definitivaAplicado())
      && condicion(row.disponible, this.disponibleAplicado())
    );
  });
  readonly filtrosAplicados = computed(() => {
    const condicion = (etiqueta: string, valor: string) => valor ? `${etiqueta}: ${presentarDatoVersion(valor === TODOS_FILTRO ? 'Todos' : valor === 'true' ? 'Sí' : 'No')}` : null;
    return [
      this.anio() ? `Año: ${presentarDatoVersion(this.anio() === TODOS_FILTRO ? 'Todos' : this.anio())}` : null,
      this.procesoAplicado() ? `Proceso: ${this.procesoAplicado() === TODOS_FILTRO ? presentarDatoVersion('Todos') : presentarProcesoVersion(this.procesoAplicado())}` : null,
      this.codigoAplicado() ? `Código: ${this.codigoAplicado()}` : null,
      this.nombreAplicado() ? `Nombre: ${presentarDatoVersion(this.nombreAplicado())}` : null,
      this.estado() ? `Estado: ${presentarDatoVersion(this.estado() === TODOS_FILTRO ? 'Todos' : this.estado())}` : null,
      condicion('Editable', this.editableAplicado()),
      condicion('Registro del Pliego', this.pliegoAplicado()),
      condicion('Vigente', this.vigenteAplicado()),
      condicion('Oficial', this.oficialAplicado()),
      condicion('Definitiva', this.definitivaAplicado()),
      condicion('Disponible', this.disponibleAplicado()),
    ].filter((filtro): filtro is string => Boolean(filtro));
  });
  readonly filtrosActivos = computed(() => {
    const condicion = (key: FilterKey, label: string, value: string) => value ? { key, label: `${label}: ${presentarDatoVersion(value === TODOS_FILTRO ? 'Todos' : value === 'true' ? 'Sí' : 'No')}` } : null;
    return [
      this.anio() ? { key: 'anio' as const, label: `Año: ${presentarDatoVersion(this.anio() === TODOS_FILTRO ? 'Todos' : this.anio())}` } : null,
      this.procesoAplicado() ? { key: 'proceso' as const, label: `Proceso: ${this.procesoAplicado() === TODOS_FILTRO ? presentarDatoVersion('Todos') : presentarDatoVersion(this.nombreProcesoSeleccionado(this.procesoAplicado()))}` } : null,
      this.codigoAplicado() ? { key: 'codigo' as const, label: `Código: ${this.codigoAplicado()}` } : null,
      this.nombreAplicado() ? { key: 'nombre' as const, label: `Nombre: ${presentarDatoVersion(this.nombreAplicado())}` } : null,
      this.estado() ? { key: 'estado' as const, label: `Estado: ${presentarDatoVersion(this.estado() === TODOS_FILTRO ? 'Todos' : this.estado())}` } : null,
      condicion('editable', 'Editable', this.editableAplicado()),
      condicion('pliego', 'Registro del Pliego', this.pliegoAplicado()),
      condicion('vigente', 'Vigente', this.vigenteAplicado()),
      condicion('oficial', 'Oficial', this.oficialAplicado()),
      condicion('definitiva', 'Definitiva', this.definitivaAplicado()),
      condicion('disponible', 'Disponible', this.disponibleAplicado()),
    ].filter((filtro): filtro is { key: FilterKey; label: string } => Boolean(filtro));
  });
  // La fila en alta se muestra para editarse, pero aún no es un registro de la
  // bandeja: no debe alterar los contadores ni la paginación hasta grabarse.
  readonly persistedFilteredRows = computed(() => this.filteredRows().filter(row => !this.esFilaNueva(row.id)));
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.persistedFilteredRows().length / this.filasPorPagina())));
  readonly filasPaginadas = computed(() => {
    const page = Math.min(this.pagina(), this.totalPaginas());
    const start = (page - 1) * this.filasPorPagina();
    return this.persistedFilteredRows().slice(start, start + this.filasPorPagina());
  });
  readonly versionesVinculables = computed(() => {
    const current = this.draft();
    return this.rows().filter(row =>
      row.id !== current?.id
      && row.disponible
      && !row.editable
      && row.estado === 'Activo'
      && (!current?.anio || row.anio === current.anio)
      && (!current?.proceso || row.proceso !== current.proceso)
    );
  });
  readonly opcionesVersionesVinculables = computed(() => {
    const draft = this.draft();
    const options: Array<{ label: string; value: string; disabled?: boolean }> = this.versionesVinculables().map(row => ({ label: presentarCodigoNombre(row.codigo, row.nombre), value: String(row.id) }));
    const linked = draft?.vinculada;
    if (linked) {
      const linkedRow = this.rows().find(row => this.esMismaVersionVinculada(row, linked));
      if (linkedRow && !options.some(option => option.value === String(linkedRow.id))) {
        options.unshift({ label: presentarCodigoNombre(linked.codigo, linked.nombre), value: String(linkedRow.id), disabled: true });
      }
      if (!linkedRow) {
        options.unshift({ label: presentarCodigoNombre(linked.codigo, linked.nombre), value: this.claveVinculoManual(linked), disabled: true });
      }
    }
    return options.length ? options : [{ label: 'No hay versiones disponibles para vincular.', value: '__sin-versiones__', disabled: true }];
  });
  readonly allSelected = computed(() => this.filteredRows().length > 0 && this.filteredRows().every(r => this.selectedIds().has(r.id)));
  readonly someSelected = computed(() => !this.allSelected() && this.filteredRows().some(r => this.selectedIds().has(r.id)));
  actualizarBusqueda(value: string): void { if (!this.condicionesEnEdicion()) this.search.set(value); }
  abrirFiltros(): void {
    if (this.condicionesEnEdicion()) return;
    this.snackbarVisible.set(false);
    this.sincronizarBorradorFiltrosConAplicados();
    this.filtrosPanelAbierto.set(true);
  }
  cerrarFiltros(): void {
    if (this.condicionesEnEdicion()) return;
    this.descartarCambiosFiltros();
  }
  descartarCambiosFiltros(): void {
    if (this.condicionesEnEdicion()) return;
    this.sincronizarBorradorFiltrosConAplicados();
    this.filtrosPanelAbierto.set(false);
  }
  quitarFiltroAplicado(key: FilterKey): void {
    if (this.condicionesEnEdicion()) return;
    switch (key) {
      case 'anio': this.anio.set(''); break;
      case 'proceso': this.procesoAplicado.set(''); break;
      case 'codigo': this.codigoAplicado.set(''); break;
      case 'nombre': this.nombreAplicado.set(''); break;
      case 'estado': this.estado.set(''); break;
      case 'editable': this.editableAplicado.set(''); break;
      case 'pliego': this.pliegoAplicado.set(''); break;
      case 'vigente': this.vigenteAplicado.set(''); break;
      case 'oficial': this.oficialAplicado.set(''); break;
      case 'definitiva': this.definitivaAplicado.set(''); break;
      case 'disponible': this.disponibleAplicado.set(''); break;
    }
    // El panel siempre refleja el estado efectivo de la grilla después de
    // retirar un chip; evita que un criterio siga oculto en el borrador.
    this.sincronizarBorradorFiltrosConAplicados();
    this.pagina.set(1);
    this.persistirFiltros();
  }
  borrarFiltrosAplicados(): void {
    if (this.condicionesEnEdicion()) return;
    (['anio', 'proceso', 'codigo', 'nombre', 'estado', 'editable', 'pliego', 'vigente', 'oficial', 'definitiva', 'disponible'] as FilterKey[])
      .forEach(key => this.quitarFiltroAplicado(key));
  }
  aplicarFiltros(): void {
    if (this.condicionesEnEdicion()) return;
    this.snackbarVisible.set(false);
    this.anio.set(this.anioFiltro()); this.estado.set(this.estadoFiltro());
    const proceso = this.normalizarProcesoFiltro(this.procesoFiltro());
    const codigo = this.normalizarCodigoFiltro(this.codigoFiltro());
    this.procesoFiltro.set(proceso); this.procesoAplicado.set(proceso); this.codigoFiltro.set(codigo); this.codigoAplicado.set(codigo); this.nombreAplicado.set(this.nombreFiltro());
    this.editableAplicado.set(this.editableFiltro()); this.pliegoAplicado.set(this.pliegoFiltro()); this.vigenteAplicado.set(this.vigenteFiltro()); this.oficialAplicado.set(this.oficialFiltro()); this.definitivaAplicado.set(this.definitivaFiltro()); this.disponibleAplicado.set(this.disponibleFiltro());
    this.pagina.set(1);
    this.persistirFiltros();
    this.filtrosPanelAbierto.set(false);
  }
  cambiarProcesoFiltro(value: string): void { if (!this.condicionesEnEdicion()) this.procesoFiltro.set(this.normalizarProcesoFiltro(value)); }
  cambiarCodigoFiltro(value: string | number | string[]): void {
    if (!this.condicionesEnEdicion()) this.codigoFiltro.set(this.normalizarCodigoFiltro(value));
  }
  cambiarNombreFiltro(value: string | number | string[]): void {
    if (!this.condicionesEnEdicion()) this.nombreFiltro.set(String(value ?? ''));
  }
  cambiarPagina(delta: number): void { if (this.condicionesEnEdicion()) return; this.pagina.set(Math.min(this.totalPaginas(), Math.max(1, this.pagina() + delta))); }
  cambiarFilasPorPagina(value: number): void { if (this.condicionesEnEdicion()) return; this.filasPorPagina.set(value); this.pagina.set(1); }
  agregarFiltroDocumento(filter: string): void { if (filter === 'system') this.documentExtraFilterVisible.set(true); }
  agregarFiltroRegistro(filter: string): void { if (filter === 'process') this.recordExtraFilterVisible.set(true); }
  manejarMasOpciones(opcion: string): void {
    if (this.condicionesEnEdicion()) return;
    if (opcion === 'columns') { this.snackbarVisible.set(false); this.columnasPanelAbierto.set(true); }
    if (opcion === 'reset-demo') this.confirmacionReinicioDemoAbierta.set(true);
  }
  cerrarConfirmacionReinicioDemo(): void { this.confirmacionReinicioDemoAbierta.set(false); }
  cerrarSnackbarPorClicExterno(event: MouseEvent): void {
    // La capa transparente recibe el primer clic fuera del aviso, por lo que
    // ese gesto sólo lo cierra y nunca alcanza el control que queda debajo.
    event.preventDefault();
    event.stopPropagation();
    this.snackbarVisible.set(false);
  }
  confirmarReinicioDemo(): void {
    if (this.condicionesEnEdicion()) return;
    const base = structuredClone(BASE_VERSION_ROWS);
    this.rows.set(base); this.persistirRows(base);
    // Las claves antiguas también deben quedar reemplazadas: si la sesión se
    // recarga, no pueden revivir filas añadidas ni una inactivación previa.
    if (typeof localStorage !== 'undefined') {
      for (const key of MIGRATABLE_LOCAL_STORAGE_KEYS) localStorage.setItem(key, JSON.stringify(structuredClone(base)));
    }
    this.filaNueva.set(null); this.draft.set(null); this.editingId.set(null); this.selectedIds.set(new Set());
    this.restablecerFiltrosIniciales();
    this.editError.set(''); this.search.set(''); this.anio.set(ANIO_DEMO); this.estado.set('Activo');
    this.borrarFiltrosPersistidos();
    // El reinicio también recupera la vista inicial de la grilla: sin Descripción
    // ni el bloque completo de Versión vinculada.
    this.columnasBorrador.set(new Set(this.columnasIniciales));
    this.columnasVisibles.set(new Set(this.columnasIniciales));
    this.columnasExtendidas.set(false);
    this.snackbarVisible.set(false); this.confirmacionReinicioDemoAbierta.set(false);
  }
  cerrarPanelColumnas(): void { if (this.condicionesEnEdicion()) return; this.columnasPanelAbierto.set(false); this.columnasBorrador.set(new Set(this.columnasVisibles())); }
  readonly columnaBorradorVisible = (key: string): boolean => this.columnasBorrador().has(key);
  readonly columnaVisible = (key: string): boolean => this.columnasVisibles().has(key);
  readonly todasColumnasSeleccionadas = computed(() => this.todasLasColumnas.every(key => this.columnasBorrador().has(key)));
  readonly columnasParcialmenteSeleccionadas = computed(() => !this.todasColumnasSeleccionadas() && this.todasLasColumnas.some(key => this.columnasBorrador().has(key)));
  readonly columnasPanelModificado = computed(() => this.todasLasColumnas.some(key => this.columnasBorrador().has(key) !== this.columnasVisibles().has(key)));
  readonly seccionColumnasSeleccionada = (section: ColumnVisibilityPanelSection): boolean => section.columns.every(column => this.columnasBorrador().has(column.key));
  readonly seccionColumnasParcial = (section: ColumnVisibilityPanelSection): boolean => {
    const seleccionadas = section.columns.filter(column => this.columnasBorrador().has(column.key)).length;
    return seleccionadas > 0 && seleccionadas < section.columns.length;
  };
  seleccionarTodasColumnas(event: Event): void { if (this.condicionesEnEdicion()) return; const checked = (event.target as HTMLInputElement).checked; this.columnasBorrador.set(checked ? new Set(this.todasLasColumnas) : new Set()); }
  alternarColumna(key: string, event: Event): void {
    if (this.condicionesEnEdicion()) return;
    const section = this.seccionesColumnas.find(current => current.columns.some(column => column.key === key));
    if (section?.selectionMode === 'grouped') return;
    const next = new Set(this.columnasBorrador());
    (event.target as HTMLInputElement).checked ? next.add(key) : next.delete(key);
    this.columnasBorrador.set(next);
  }
  alternarSeccionColumnas(section: ColumnVisibilityPanelSection, event: Event): void {
    if (this.condicionesEnEdicion()) return;
    const next = new Set(this.columnasBorrador());
    const checked = (event.target as HTMLInputElement).checked;
    section.columns.forEach(column => checked ? next.add(column.key) : next.delete(column.key));
    this.columnasBorrador.set(next);
  }
  restablecerColumnas(): void { if (!this.condicionesEnEdicion()) this.columnasBorrador.set(new Set(this.columnasIniciales)); }
  aplicarColumnas(): void { if (this.condicionesEnEdicion()) return; this.snackbarVisible.set(false); this.columnasVisibles.set(new Set(this.columnasBorrador())); this.columnasExtendidas.set(this.todasLasColumnas.every(key => this.columnasBorrador().has(key))); this.columnasPanelAbierto.set(false); }
  private columnas(...items: [string, string][]): DocumentsRecordsColumn[] { return items.map(([key, label]) => ({ key, label, visibility: 'visible', group: 'more' })); }
  private opcionesVinculadas(values: Array<string | undefined>): { label: string; value: string }[] {
    const unique = [...new Set(values.filter((value): value is string => Boolean(value)))];
    return [{ label: 'Todos', value: '' }, ...unique.map(value => ({ label: value, value }))];
  }
  /** Los cambios viven durante la sesión actual; login restablece los registros base. */
  private persistirRows(rows: VersionRow[] = this.rows()): void {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(rows));
  }
  /** Los filtros de la grilla sobreviven volver del formulario durante la sesión. */
  private persistirFiltros(): void {
    if (typeof sessionStorage === 'undefined') return;
    const filtros: CatalogFilters = {
      anio: this.anio(), proceso: this.procesoAplicado(), codigo: this.codigoAplicado(), nombre: this.nombreAplicado(), estado: this.estado(),
      editable: this.editableAplicado(), pliego: this.pliegoAplicado(), vigente: this.vigenteAplicado(), oficial: this.oficialAplicado(), definitiva: this.definitivaAplicado(), disponible: this.disponibleAplicado(),
    };
    sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filtros));
  }
  private restaurarFiltrosDeSesion(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const filtros = JSON.parse(sessionStorage.getItem(FILTERS_STORAGE_KEY) ?? 'null') as CatalogFilters | null;
      if (!filtros) return;
      const proceso = this.normalizarProcesoFiltro(filtros.proceso);
      this.anio.set(filtros.anio); this.anioFiltro.set(filtros.anio); this.procesoAplicado.set(proceso); this.procesoFiltro.set(proceso); this.codigoAplicado.set(filtros.codigo); this.codigoFiltro.set(filtros.codigo); this.nombreAplicado.set(filtros.nombre); this.nombreFiltro.set(filtros.nombre); this.estado.set(filtros.estado); this.estadoFiltro.set(filtros.estado);
      this.editableAplicado.set(filtros.editable); this.editableFiltro.set(filtros.editable); this.pliegoAplicado.set(filtros.pliego); this.pliegoFiltro.set(filtros.pliego); this.vigenteAplicado.set(filtros.vigente); this.vigenteFiltro.set(filtros.vigente); this.oficialAplicado.set(filtros.oficial); this.oficialFiltro.set(filtros.oficial); this.definitivaAplicado.set(filtros.definitiva); this.definitivaFiltro.set(filtros.definitiva); this.disponibleAplicado.set(filtros.disponible); this.disponibleFiltro.set(filtros.disponible);
      if (proceso !== filtros.proceso) this.persistirFiltros();
    } catch { this.borrarFiltrosPersistidos(); }
  }
  private borrarFiltrosPersistidos(): void {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(FILTERS_STORAGE_KEY);
  }
  private aplicarFiltrosDeRegistro(anio: string, proceso: string): void {
    this.anio.set(anio);
    this.anioFiltro.set(anio);
    this.procesoAplicado.set(proceso);
    this.procesoFiltro.set(proceso);
    this.pagina.set(1);
    this.persistirFiltros();
  }
  private sincronizarBorradorFiltrosConAplicados(): void {
    this.anioFiltro.set(this.anio()); this.procesoFiltro.set(this.procesoAplicado()); this.codigoFiltro.set(this.codigoAplicado()); this.nombreFiltro.set(this.nombreAplicado()); this.estadoFiltro.set(this.estado());
    this.editableFiltro.set(this.editableAplicado()); this.pliegoFiltro.set(this.pliegoAplicado()); this.vigenteFiltro.set(this.vigenteAplicado()); this.oficialFiltro.set(this.oficialAplicado()); this.definitivaFiltro.set(this.definitivaAplicado()); this.disponibleFiltro.set(this.disponibleAplicado());
  }
  private normalizarProcesoFiltro(proceso: string): string {
    if (proceso === TODOS_FILTRO) return TODOS_FILTRO;
    const normalizado = normalizarProcesoDemo(proceso);
    return normalizado === 'M02.01.02.01 Programación Multianual Presupuestaria - PMP' ? '' : normalizado;
  }
  private normalizarCodigoFiltro(codigo: string | number | string[]): string {
    return String(codigo ?? '').replace(/\D/g, '');
  }
  private restablecerFiltrosIniciales(): void {
    this.anio.set(ANIO_DEMO); this.estado.set('Activo'); this.procesoAplicado.set(PROCESO_ASIGNACION); this.codigoAplicado.set(''); this.nombreAplicado.set('');
    this.editableAplicado.set(''); this.pliegoAplicado.set(''); this.vigenteAplicado.set(''); this.oficialAplicado.set(''); this.definitivaAplicado.set(''); this.disponibleAplicado.set('');
    this.sincronizarBorradorFiltrosConAplicados();
    this.pagina.set(1);
  }
  private leerFilasPersistidas(): VersionRow[] | null {
    const sesion = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_STORAGE_KEY) : null;
    if (sesion) return JSON.parse(sesion) as VersionRow[];

    if (typeof localStorage === 'undefined') return null;
    for (const key of MIGRATABLE_LOCAL_STORAGE_KEYS) {
      const valor = localStorage.getItem(key);
      if (!valor) continue;
      const filas = JSON.parse(valor) as VersionRow[];
      // Se conserva la clave histórica y sólo se sincronizan los nombres.
      const normalizadas = this.normalizarEscenarioDemo(filas);
      localStorage.setItem(key, JSON.stringify(normalizadas));
      return normalizadas;
    }
    return null;
  }
  readonly condicionesVisibles = computed<ConditionKey[]>(() => CONDITION_KEYS.filter(key => this.columnaVisible(key)));
  readonly vinculadasVisibles = computed(() => ['vinculadaAnio', 'vinculadaProceso', 'vinculadaCodigo', 'vinculadaNombre'].filter(key => this.columnaVisible(key)));
  readonly vigenciaVisibles = computed(() => ['estado', 'desde', 'hasta'].filter(key => this.columnaVisible(key)));
  readonly anchoColumnaAccionesPx = 104;
  readonly anchoGrillaPx = computed(() => {
    const bases: Array<[string, number]> = [
      ['anio', 58], ['codigo', 68], ['descripcion', 320],
      ['estado', 130], ['desde', 108], ['hasta', 108]
    ];
    const anchoGeneral = bases.reduce((total, [key, width]) => total + (this.columnaVisible(key) ? width : 0), 0);
    // Proceso y Nombre preservan los anchos validados para no fragmentar sus
    // denominaciones. Si el contenedor es mayor, el navegador puede ampliar
    // la tabla sin reducir las demás columnas.
    const anchoFlexible = (this.columnaVisible('proceso') ? 285 : 0) + (this.columnaVisible('nombre') ? 315 : 0);
    const anchoCondiciones = this.condicionesVisibles().reduce((total, key) => total + this.anchoColumnaPropiedadPx(key), 0);
    const anchoVinculadas = this.vinculadasVisibles().reduce((total, key) => total + this.anchoColumnaVinculadaPx(key), 0);
    return anchoGeneral + anchoFlexible + anchoCondiciones + anchoVinculadas + this.anchoColumnaAccionesPx;
  });
  readonly presentarDato = presentarDatoVersion;
  readonly presentarProceso = presentarProcesoVersion;
  etiquetaColumna(key: string): string { return ({ editable: 'Editable', pliego: 'Registro del Pliego', vigente: 'Vigente', oficial: 'Oficial', definitiva: 'Definitiva', disponible: 'Disponible', vinculadaAnio: 'Año', vinculadaProceso: 'Proceso', vinculadaCodigo: 'Código', vinculadaNombre: 'Nombre', estado: 'Estado', desde: 'Fecha desde', hasta: 'Fecha hasta' } as Record<string, string>)[key] ?? key; }
  anchoColumnaPropiedadPx(_key: ConditionKey): number { return 120; }
  anchoColumnaVigenciaPx(key: string): number { return ({ estado: 130, desde: 108, hasta: 108 } as Record<string, number>)[key] ?? 0; }
  desplazamientoColumnaFija(key: 'anio' | 'proceso' | 'codigo' | 'nombre'): number {
    const orden: Array<'anio' | 'proceso' | 'codigo' | 'nombre'> = ['anio', 'proceso', 'codigo', 'nombre'];
    const anchos: Record<typeof key, number> = { anio: 58, proceso: 285, codigo: 68, nombre: 315 };
    return orden.slice(0, orden.indexOf(key)).reduce((total, columna) => total + (this.columnaVisible(columna) ? anchos[columna] : 0), 0);
  }
  private nombreProcesoSeleccionado(proceso: string): string {
    return PROCESOS_VERSIONES_DEMO.find(item => `${item.codigo} ${item.nombre}` === proceso)?.nombre ?? proceso;
  }
  anchoColumnaVinculadaPx(key: string): number { return ({ vinculadaAnio: 80, vinculadaProceso: 300, vinculadaCodigo: 120, vinculadaNombre: 300 } as Record<string, number>)[key] ?? 0; }
  anchoColumnaVinculada(key: string): string { return `px-siaf-md text-left${key === 'vinculadaNombre' ? ' border-r border-[var(--sys-color-divider-strong)]' : ''}`; }
  claseCeldaVinculada(key: string): string { return `min-w-0 px-siaf-sm${key === 'vinculadaProceso' ? ' whitespace-normal leading-[normal]' : ''}${key === 'vinculadaNombre' ? ' border-r border-[var(--sys-color-divider-strong)] align-top' : ''}`; }
  valorVinculado(row: VersionRow, key: string): string { const link = this.editingId() === row.id ? this.draft()?.vinculada : row.vinculada; return ({ vinculadaAnio: link?.anio, vinculadaProceso: link?.proceso, vinculadaCodigo: link?.codigo, vinculadaNombre: link?.nombre } as Record<string, string | undefined>)[key] ?? ''; }
  presentarValorVinculado(row: VersionRow, key: string): string {
    const valor = this.valorVinculado(row, key);
    return key === 'vinculadaProceso' ? presentarProcesoVersion(valor) : presentarDatoVersion(valor);
  }
  private readonly todasLasColumnas = ['anio', 'proceso', 'codigo', 'nombre', 'descripcion', 'editable', 'pliego', 'vigente', 'oficial', 'definitiva', 'disponible', 'vinculadaAnio', 'vinculadaProceso', 'vinculadaCodigo', 'vinculadaNombre', 'estado', 'desde', 'hasta'];
  esEdicionCondiciones(id: number): boolean { return this.filaEditandoCondiciones() === id; }
  puedeEditarCondiciones(row: VersionRow): boolean {
    const editingId = this.filaEditandoCondiciones();
    return row.estado === 'Activo' && !this.guardandoCondiciones() && (editingId === null || editingId === row.id);
  }
  valorCondicionEnEdicion(condition: ConditionKey): boolean { return this.borradorCondiciones()?.[condition] ?? false; }
  alternarEdicionCondiciones(row: VersionRow, event: Event): void {
    event.stopPropagation();
    if (!this.puedeEditarCondiciones(row)) return;
    if (this.esEdicionCondiciones(row.id)) {
      if (this.puedeGrabarCondiciones(row)) this.confirmacionCancelacionCondicionesAbierta.set(true);
      else this.finalizarEdicionCondiciones();
      return;
    }
    this.errorCondiciones.set('');
    this.filtrosPanelAbierto.set(false);
    this.columnasPanelAbierto.set(false);
    const draft = Object.fromEntries(CONDITION_KEYS.map(key => [key, row[key]])) as ConditionDraft;
    this.filaEditandoCondiciones.set(row.id);
    this.borradorCondiciones.set(draft);
    this.conditionEditLock.setLocked(true);
  }
  actualizarCondicionDeFila(row: VersionRow, condition: ConditionKey, event: Event): void {
    event.stopPropagation();
    if (row.estado !== 'Activo' || !this.esEdicionCondiciones(row.id) || this.guardandoCondiciones()) return;
    const checked = (event.target as HTMLInputElement).checked;
    const draft = this.borradorCondiciones();
    if (!draft) return;
    const incompatibles: ConditionKey[] = ['disponible', 'oficial', 'definitiva'];
    const conflicto = checked && (
      (condition === 'editable' && incompatibles.some(key => draft[key]))
      || (incompatibles.includes(condition) && draft.editable)
    );
    if (conflicto) {
      this.errorCondiciones.set(MENSAJE_INCOMPATIBILIDAD_EDITABLE);
      (event.target as HTMLInputElement).checked = false;
      return;
    }
    const next = { ...draft, [condition]: checked } as ConditionDraft;
    this.borradorCondiciones.set(next);
    this.errorCondiciones.set('');
  }
  puedeGrabarCondiciones(row: VersionRow): boolean {
    if (row.estado !== 'Activo' || !this.esEdicionCondiciones(row.id) || this.guardandoCondiciones()) return false;
    const draft = this.borradorCondiciones();
    return !!draft && CONDITION_KEYS.some(key => draft[key] !== row[key]);
  }
  solicitarGrabacionCondiciones(row: VersionRow, event: Event): void {
    event.stopPropagation();
    if (!this.puedeGrabarCondiciones(row) || this.guardandoCondiciones()) return;
    const draft = this.borradorCondiciones();
    if (!draft) return;
    const candidate = { ...row, ...draft };
    const validationError = this.validarCondicionesDeFila(candidate);
    if (validationError) {
      this.errorCondiciones.set(validationError);
      return;
    }
    this.confirmacionGrabacionCondicionesAbierta.set(true);
  }
  cerrarConfirmacionCancelacionCondiciones(): void { this.confirmacionCancelacionCondicionesAbierta.set(false); }
  confirmarCancelacionCondiciones(): void {
    this.confirmacionCancelacionCondicionesAbierta.set(false);
    this.finalizarEdicionCondiciones();
  }
  cerrarErrorCondiciones(): void { this.errorCondiciones.set(''); }
  cerrarConfirmacionGrabacionCondiciones(): void { this.confirmacionGrabacionCondicionesAbierta.set(false); }
  confirmarGrabacionCondiciones(): void {
    const id = this.filaEditandoCondiciones();
    const row = id === null ? undefined : this.rows().find(current => current.id === id);
    if (!row || !this.puedeGrabarCondiciones(row) || this.guardandoCondiciones()) {
      this.confirmacionGrabacionCondicionesAbierta.set(false);
      return;
    }
    const draft = this.borradorCondiciones();
    if (!draft) return;
    const candidate = { ...row, ...draft };
    const validationError = this.validarCondicionesDeFila(candidate);
    if (validationError) {
      this.confirmacionGrabacionCondicionesAbierta.set(false);
      this.errorCondiciones.set(validationError);
      return;
    }

    this.guardandoCondiciones.set(true);
    this.filaGuardandoCondiciones.set(row.id);
    this.confirmacionGrabacionCondicionesAbierta.set(false);
    this.errorCondiciones.set('');
    try {
      const saved = { ...candidate, auditadoEn: new Date().toLocaleString('es-PE') };
      const nextRows = this.rows().map(current => current.id === row.id ? saved : current);
      // Se persiste antes de mutar la señal: ante un error se mantiene la
      // fila y el borrador para que la persona pueda reintentar el guardado.
      this.persistirRows(nextRows);
      this.rows.set(nextRows);
      this.finalizarEdicionCondiciones();
      this.mensajeSnackbar.set('Propiedades de versión actualizadas con éxito');
      this.snackbarVisible.set(true);
    } catch {
      this.errorCondiciones.set('No se pudieron grabar las propiedades de versión. Intente nuevamente.');
    } finally {
      this.guardandoCondiciones.set(false);
      this.filaGuardandoCondiciones.set(null);
    }
  }
  private finalizarEdicionCondiciones(): void {
    this.filaEditandoCondiciones.set(null);
    this.borradorCondiciones.set(null);
    this.errorCondiciones.set('');
    this.conditionEditLock.setLocked(false);
  }
  private validarCondicionesDeFila(row: VersionRow): string {
    if (row.editable && (row.disponible || row.oficial || row.definitiva)) return MENSAJE_INCOMPATIBILIDAD_EDITABLE;
    for (const [condicion, etiqueta] of [['oficial', 'Oficial'], ['definitiva', 'Definitiva'], ['disponible', 'Disponible'], ['vigente', 'Vigente']] as const) {
      const conflicto = this.rows().find(other => other.id !== row.id && other.anio === row.anio && other.proceso === row.proceso && other[condicion]);
      if (row[condicion] && conflicto) return `No se puede guardar: la versión ${conflicto.codigo} ya tiene la condición ${etiqueta} para el año ${row.anio} y el proceso seleccionado.`;
    }
    return '';
  }
  crearVersion(): void { if (!this.condicionesEnEdicion()) void this.router.navigateByUrl('/procesos/catalogo-versiones/nuevo'); }
  esFilaNueva(id: number): boolean { return this.filaNueva()?.id === id; }
  alternarDescripcionPopover(id: number): void {
    this.descripcionPopoverId.update(current => current === id ? null : id);
  }
  cerrarDescripcionPopover(): void { this.descripcionPopoverId.set(null); }
  editarVersion(row: VersionRow): void {
    // La fila de condiciones mantiene su propio borrador. Mientras exista,
    // cualquier activación de una fila (ratón o teclado) debe conservarlo y
    // no navegar al formulario de versión.
    if (this.filaEditandoCondiciones() !== null) return;
    void this.router.navigateByUrl('/procesos/catalogo-versiones/nuevo', {
      state: { edicionVersion: true, registroVersion: structuredClone(row) }
    });
  }
  updateDraft(field: 'anio' | 'proceso' | 'codigo' | 'nombre' | 'descripcion' | 'estado', value: string): void {
    const draft = this.draft();
    if (!draft) return;
    const isNew = this.esFilaNueva(draft.id);
    const next = { ...draft, [field]: value } as VersionRow;
    if (isNew && (field === 'anio' || field === 'proceso')) {
      next.codigo = this.siguienteCodigo(next.anio, next.proceso);
    }
    this.draft.set(next);
    this.editError.set(this.mensajeConflictoCondiciones(next) || this.mensajeInactivacionBloqueada(next));
  }
  updateCondition(condition: string, checked: boolean): void {
    const draft = this.draft();
    if (!draft) return;
    if (condition === 'disponible' && checked && draft.editable) { this.editError.set('Disponible no puede marcarse mientras Editable esté seleccionado.'); return; }
    const next = { ...draft, [condition]: checked, ...(condition === 'editable' && checked ? { disponible: false } : {}) } as VersionRow;
    this.draft.set(next);
    this.editError.set(this.mensajeConflictoCondiciones(next) || this.mensajeInactivacionBloqueada(next));
  }
  motivoGrabacion = (): string => {
    const draft = this.draft(); const id = this.editingId();
    if (!draft || id === null) return '';
    if (this.editError()) return this.editError();
    const motivoBaja = this.mensajeInactivacionBloqueada(draft);
    if (motivoBaja) return motivoBaja;
    if (!draft.anio.trim()) return 'Debe completar el Año.';
    if (!draft.proceso) return 'Debe seleccionar un Proceso.';
    if (!draft.codigo.trim()) return 'Debe completar el Código.';
    if (!draft.nombre.trim()) return 'Debe completar el Nombre.';
    if (!draft.descripcion.trim()) return 'Debe completar la Descripción.';
    if (draft.descripcion.length > 500) return 'La descripción no puede exceder los 500 caracteres.';
    if (!this.esFilaNueva(id)) {
      const original = this.rows().find(row => row.id === id);
      if (draft.estado === 'Inactivo' && original?.estado === 'Activo' && this.esFechaAnterior(fechaOperacionActual(), original.desde)) {
        return 'La Fecha hasta no puede ser anterior a la Fecha desde.';
      }
      if (original && JSON.stringify(draft) === JSON.stringify(original)) return 'Realice al menos un cambio para grabar.';
    }
    return '';
  };
  puedeGrabarEdicion = (): boolean => !!this.draft() && !this.motivoGrabacion();
  solicitarCancelacionFila(): void { if (this.editingId() !== null) this.confirmacionCancelacionFilaAbierta.set(true); }
  cerrarConfirmacionCancelacionFila(): void { this.confirmacionCancelacionFilaAbierta.set(false); }
  confirmarCancelacionFila(): void {
    const id = this.editingId();
    if (id === null) return;
    if (this.esFilaNueva(id)) this.filaNueva.set(null);
    this.confirmacionCancelacionFilaAbierta.set(false); this.draft.set(null); this.editingId.set(null);
    this.editError.set(''); this.selectedIds.set(new Set());
  }
  solicitarGrabacionEdicion(): void {
    if (!this.puedeGrabarEdicion()) return;
    this.confirmacionGrabacionAbierta.set(true);
  }
  cerrarConfirmacionGrabacion(): void { this.confirmacionGrabacionAbierta.set(false); }
  confirmarGrabacionEdicion(): void {
    if (!this.puedeGrabarEdicion()) return;
    this.confirmacionGrabacionAbierta.set(false);
    const draft = this.draft()!;
    const original = this.rows().find(row => row.id === draft.id);
    const saved = {
      ...draft,
      // Una baja lógica conserva la fecha de inicio y registra la fecha local
      // del sistema como cierre solo al cambiar desde Activo. Volver a Activo
      // retira el cierre y editar una baja existente conserva su fecha.
      hasta: draft.estado === 'Inactivo' ? (original?.estado === 'Inactivo' ? draft.hasta : fechaOperacionActual()) : '-',
      auditadoEn: new Date().toLocaleString('es-PE')
    };
    const isNew = this.esFilaNueva(saved.id);
    const index = this.rows().findIndex(row => row.id === saved.id);
    this.rows.update(rows => index >= 0 ? rows.map(row => row.id === saved.id ? saved : row) : [...rows, saved]);
    this.filaNueva.set(null); this.persistirRows(); this.editingId.set(null); this.draft.set(null); this.editError.set(''); this.selectedIds.set(new Set()); this.mensajeSnackbar.set(isNew ? 'Registro agregado con éxito' : 'Registro actualizado con éxito'); this.snackbarVisible.set(true);
  }
  valorSeleccionVinculada(): string {
    const linked = this.draft()?.vinculada;
    if (!linked) return '';
    const version = this.rows().find(row => this.esMismaVersionVinculada(row, linked));
    return version ? String(version.id) : this.claveVinculoManual(linked);
  }
  seleccionarVersionVinculada(id: string): void {
    const version = this.versionesVinculables().find(row => String(row.id) === id);
    const draft = this.draft();
    if (!version || !draft) return;
    this.draft.set({ ...draft, vinculada: { anio: version.anio, proceso: version.proceso, codigo: version.codigo, nombre: version.nombre } });
    this.editError.set(this.mensajeConflictoCondiciones(this.draft()!) || this.mensajeInactivacionBloqueada(this.draft()!));
  }
  private siguienteCodigo(anio: string, proceso: string): string {
    if (!anio.trim() || !proceso) return '';
    const maximo = this.rows().filter(row => row.anio === anio && row.proceso === proceso).reduce((max, row) => Math.max(max, Number.parseInt(row.codigo, 10) || 0), 0);
    return String(maximo + 1);
  }
  /** Migra sólo el escenario histórico de esta demostración al año centralizado. */
  private normalizarEscenarioDemo(filas: VersionRow[]): VersionRow[] {
    return filas.map(fila => {
      const desde = this.normalizarFechaDeVigencia(fila.desde);
      const hasta = this.normalizarFechaDeVigencia(fila.hasta);
      const activoConCierre = fila.estado === 'Activo' && hasta && hasta !== '-';
      return {
        ...fila,
        proceso: normalizarProcesoDemo(fila.proceso),
        // El Año identifica el ejercicio fiscal 2027; las vigencias son
        // operaciones realizadas durante 2026. Esta migración alcanza la
        // sesión ya abierta sin quitar altas ni preferencias del usuario.
        ...(fila.anio === '2026' ? { anio: ANIO_DEMO } : {}),
        // RN-GEN-028: corrige sesiones de una reactivación ya grabada; una
        // versión activa inicia la nueva vigencia el día de su último cierre.
        desde: activoConCierre ? hasta : desde,
        hasta: activoConCierre ? '-' : hasta,
        auditadoEn: fila.auditadoEn.replace('/2027', '/2026'),
        ...(fila.vinculada ? { vinculada: { ...fila.vinculada, proceso: normalizarProcesoDemo(fila.vinculada.proceso), ...(fila.vinculada.anio === '2026' ? { anio: ANIO_DEMO } : {}) } } : {}),
      };
    });
  }
  private normalizarFechaDeVigencia(fecha: string): string {
    return fecha.replace(/\/2027$/, '/2026');
  }
  private mensajeConflictoCondiciones(row: VersionRow): string {
    for (const [condicion, etiqueta] of [['oficial', 'Oficial'], ['definitiva', 'Definitiva'], ['disponible', 'Disponible'], ['vigente', 'Vigente']] as const) {
      const conflicto = this.rows().find(other => other.id !== row.id && other.anio === row.anio && other.proceso === row.proceso && other[condicion]);
      if (row[condicion] && conflicto) return `No se puede guardar: la versión ${conflicto.codigo} ya tiene la condición ${etiqueta} para el año ${row.anio} y el proceso seleccionado.`;
    }
    return '';
  }
  private mensajeInactivacionBloqueada(row: VersionRow): string {
    const original = this.rows().find(other => other.id === row.id);
    if (!original || original.estado !== 'Activo' || row.estado !== 'Inactivo') return '';
    const referenciasActivas = this.rows().filter(other =>
      other.id !== row.id
      && other.estado === 'Activo'
      && !!other.vinculada
      && this.esMismaVersionVinculada(original, other.vinculada)
    );
    if (!referenciasActivas.length) return '';
    const identificaciones = referenciasActivas.map(version => `«${presentarCodigoNombre(version.codigo, version.nombre)}»`);
    return identificaciones.length === 1
      ? `No se puede inactivar la versión porque está vinculada a la versión activa ${identificaciones[0]}.`
      : `No se puede inactivar la versión porque está vinculada a las versiones activas ${identificaciones.join(', ')}.`;
  }
  private esFechaAnterior(fecha: string, referencia: string): boolean {
    const aNumero = (valor: string) => {
      const [dia, mes, anio] = valor.split('/').map(Number);
      return new Date(anio, mes - 1, dia).getTime();
    };
    return aNumero(fecha) < aNumero(referencia);
  }
  private esMismaVersionVinculada(row: VersionRow, linked: NonNullable<VersionRow['vinculada']>): boolean {
    return row.anio === linked.anio && row.proceso === linked.proceso && row.codigo === linked.codigo;
  }
  private claveVinculoManual(linked: NonNullable<VersionRow['vinculada']>): string { return `linked:${linked.anio}:${linked.proceso}:${linked.codigo}:${linked.nombre}`; }
  toggleRow(id: number): void { const next = new Set(this.selectedIds()); next.has(id) ? next.delete(id) : next.add(id); this.selectedIds.set(next); }
  toggleAll(checked: boolean): void { const next = new Set(this.selectedIds()); this.filteredRows().forEach(r => checked ? next.add(r.id) : next.delete(r.id)); this.selectedIds.set(next); }
  seleccionarPestana(tab: string): void {
    this.activeTab.set(tab === 'records' ? 'records' : 'documents');
    this.documentHistoryOpen.set(false);
  }
  abrirHistorialDocumento(row: VersionDocumentRow): void {
    this.documentHistorySummary.set({
      solicitudId: '', document: row.documento, number: row.numero, actionType: row.tipoAccion,
      staticRows: row.numero === '0002'
        ? [{ usuario: 'JUAN DOE PEREZ', rol: 'DGPP', fecha: '19/02/2027', hora: '08:00:59', estado: 'ACEPTADO', comentario: '' }]
        : [],
    });
    this.documentHistoryOpen.set(true);
  }
}
