import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../Servicios/auth';

// "¿Olvidaste tu contraseña?" paso 1: el usuario escribe su email y le llega un link
@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-recuperar-password',
  styleUrls: ['../login-form/login-form.css', './recuperar-password.css'],
  templateUrl: './recuperar-password.html',
})
export class RecuperarPassword {
  private fb = inject(FormBuilder)
  private auth = inject(Auth)
  
  error = signal('')
  cargando = signal(false)
  // Cuando es true se muestra el aviso "revisá tu mail" en lugar del formulario
  enviado = signal(false);

  formulario = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
  });

  onSubmit() {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    this.error.set('');

    this.auth.olvidePassword(this.formulario.getRawValue().email).subscribe({
      next: () => {
        this.enviado.set(true);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 0) {
          this.error.set('No se pudo conectar con el servidor');
        } else {
          this.error.set(err.error?.error || 'No se pudo enviar el link. Probá de nuevo.');
        }
        this.cargando.set(false);
      },
    });
  }
}