import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CheckboxComponent } from './checkbox.component';

@Component({
  standalone: true,
  imports: [CheckboxComponent],
  template: `<siaf-checkbox label="Propiedad" [checked]="checked" (checkedChange)="cambiar($event)" />`
})
class HostComponent {
  checked = false;
  aceptarCambio = false;

  cambiar(valor: boolean): void {
    if (this.aceptarCambio) this.checked = valor;
  }
}

describe('CheckboxComponent', () => {
  let fixture: ComponentFixture<HostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('restaura el valor visual anterior cuando el consumidor rechaza el cambio', () => {
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    input.checked = true;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.checked).toBeFalse();
    expect(input.checked).toBeFalse();
  });

  it('refleja un cambio aceptado por el consumidor', () => {
    fixture.componentInstance.aceptarCambio = true;
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    input.checked = true;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.checked).toBeTrue();
    expect(input.checked).toBeTrue();
  });
});
