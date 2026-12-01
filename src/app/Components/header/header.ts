import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../Servicios/auth';
import { PerfilService } from '../../Servicios/perfil-service';
import { MatchAvisos } from '../../Servicios/match-avisos';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  private auth = inject(Auth);
  private perfilService = inject(PerfilService);
  private router = inject(Router);
  // Cantidad de matches nuevos, para el número al lado de "Match"
  matchesNuevos = inject(MatchAvisos).cantidad;

  // Nombre del usuario logueado, para las iniciales del círculo
  private nombreCompleto = signal('');
  menuAbierto = signal(false);

  iniciales = computed(() => {
    const partes = this.nombreCompleto().trim().split(/\s+/).filter(Boolean);
    const letras = partes.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('');
    return letras || (this.auth.email() ?? '?').charAt(0).toUpperCase();
  });

  constructor() {
    // Cada vez que cambia la sesión (login / logout) se actualiza el nombre
    effect(() => {
      if (this.auth.estaLogueado()) {
        this.perfilService.getPerfil().subscribe({
          next: (p) => this.nombreCompleto.set(`${p.nombre} ${p.apellido}`),
          error: () => this.nombreCompleto.set(''),
        });
      } else {
        this.nombreCompleto.set('');
        this.menuAbierto.set(false);
      }
    });
  }

  estaLogueado() {
    return this.auth.estaLogueado();
  }

  esAdmin() {
    return this.auth.esAdmin();
  }

  alternarMenu() {
    this.menuAbierto.update((v) => !v);
  }

  cerrarMenu() {
    this.menuAbierto.set(false);
  }

  // Click afuera del menú de la cuenta -> se cierra
  @HostListener('document:click', ['$event'])
  clickAfuera(evento: MouseEvent) {
    if (!(evento.target as HTMLElement).closest('.usuario')) this.cerrarMenu();
  }

  // En la landing, los links llevan a cada sección de la página
  irASeccion(id: string) {
    this.router.navigate(['/'], { fragment: id }).then(() => {
      // Si veníamos de otra página, esperamos a que la landing termine de dibujarse
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
    });
  }

  cerrarSesion() {
    this.cerrarMenu();
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }
}
