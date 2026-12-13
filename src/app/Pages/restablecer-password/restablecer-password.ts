import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {AbstractControl, FormBuilder,ReactiveFormsModule,ValidationErrors, Validators,} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Auth } from '../../Servicios/auth';

// Validador del grupo: las dos contraseñas tienen que ser iguales
function coinciden(grupo: AbstractControl): ValidationErrors | null {
  const nueva = grupo.get('nueva')?.value;
  const confirmar = grupo.get('confirmar')?.value;
  return nueva && confirmar && nueva !== confirmar ? { noCoinciden: true } : null;
}

// "¿Olvidaste tu contraseña?" paso 2: se llega desde el link del mail
// (/restablecer-password?token=...) y se elige la contraseña nueva
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-restablecer-password',
  styleUrls: ['../login-form/login-form.css', '../recuperar-password/recuperar-password.css'],
  templateUrl: './restablecer-password.html',
})
export class RestablecerPassword {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);

  // El token viene en la URL del mail: ?token=...
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token') ?? '';

  error = signal('');
  // true cuando el back dice que el link venció o ya se usó: se ofrece pedir otro
  linkInvalido = signal(false);
  cargando = signal(false);
  listo = signal(false);

  formulario = this.fb.nonNullable.group(
    {
      nueva: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
      confirmar: ['', [Validators.required]],
    },
    { validators: coinciden }
  );

  onSubmit() {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.error.set('');

    this.auth.restablecerPassword(this.token, this.formulario.getRawValue().nueva).subscribe({
      next: () => {
        this.listo.set(true);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 0) {
          this.error.set('No se pudo conectar con el servidor');
        } else {
          const mensaje: string = err.error?.error || 'No se pudo cambiar la contraseña';
          this.error.set(mensaje);
          // El back responde un mensaje con "link" cuando el token no sirve (vencido, usado o inventado)
          this.linkInvalido.set(mensaje.includes('link'));
        }
        this.cargando.set(false);
      },
    });
  }
}