import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Auth } from './auth';
import { MatchService } from './match-service';
import { UsuarioMatch } from '../Models/usuario-match';

// Matches nuevos que el usuario todavía no vio (los que se formaron con el like del otro).
// Un solo lugar con esa lista: la usan el contador del header, la ventana "¡Tenés un match!"
// y la pestaña "Mis matches". Se pide al back al iniciar sesión y cada 20 segundos.
@Injectable({ providedIn: 'root' })
export class MatchAvisos {
  private auth = inject(Auth);
  private matchService = inject(MatchService);

  readonly nuevos = signal<UsuarioMatch[]>([]);
  readonly cantidad = computed(() => this.nuevos().length);

  private intervalo?: ReturnType<typeof setInterval>;

  constructor() {
    effect(() => {
      clearInterval(this.intervalo);
      if (this.auth.estaLogueado()) {
        this.refrescar();
        this.intervalo = setInterval(() => this.refrescar(), 20000);
      } else {
        this.nuevos.set([]);
      }
    });
  }

  refrescar() {
    this.matchService.getNuevos().subscribe({
      next: (lista) => this.nuevos.set(Array.isArray(lista) ? lista : []),
      // Si falla se deja lo que había: se vuelve a intentar en el próximo ciclo
      error: () => {},
    });
  }

  // Ya lo vio: sale del contador enseguida, sin esperar al back
  marcarVisto(id: number) {
    this.nuevos.update((lista) => lista.filter((m) => m.id !== id));
    this.matchService.marcarVisto(id).subscribe({ error: () => {} });
  }

  marcarTodosVistos() {
    this.nuevos().forEach((m) => this.marcarVisto(m.id));
  }
}
